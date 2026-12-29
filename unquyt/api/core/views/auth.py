"""Logins, sessions, gym signup, and validation endpoints."""
import logging
import os
import re

from ..http import ApiError, client_ip, endpoint, issue_token, need
from ..models import AuthUser, Gym, Profile
from ..services import accounts, alerts, limits
from ..services import validation as v

HOME = {"PLATFORM_ADMIN": "/superadmin", "OWNER": "/owner", "TRAINER": "/trainer", "MEMBER": "/member"}
log = logging.getLogger("unquyt")
DEMO_EMAIL = re.compile(r"^demo-(owner|trainer|member)@unquyt\.dev$")


def session_payload(user: AuthUser, notice: str | None = None) -> dict:
    p = Profile.objects.filter(user_id=user.id).first()
    return {"token": issue_token(user), "role": p.role if p else None, "home": HOME.get(p.role, "/login") if p else "/login",
            "notice": notice}


@endpoint(methods=("POST",), auth="public")
def login(request):
    email, password = need(request.json, "email", "password")
    user = accounts.authenticate(email, password, client_ip(request))
    if not user:
        raise ApiError(401, "Incorrect email or password.")
    p = Profile.objects.filter(user_id=user.id).first()
    if not p or not p.is_active:
        raise ApiError(403, "This account isn't linked to an active gym. Contact your gym.")
    return session_payload(user)


@endpoint(methods=("POST",), auth="public")
def register_gym(request):
    user, gym, notice = accounts.register_gym(request.json, client_ip(request))
    return session_payload(user, notice)


@endpoint(methods=("GET",))
def me(request):
    c = request.caller
    out = {"userId": str(c.user.id), "email": c.user.email, "role": c.role,
           "profileId": str(c.profile.id) if c.profile else None}
    if c.gym:
        out["gym"] = {"id": str(c.gym.id), "name": c.gym.name, "entitlements": limits.entitlements(c.gym)}
    return out


@endpoint(methods=("POST",))
def change_password(request):
    current, new = need(request.json, "current", "new")
    if not accounts.authenticate(request.caller.user.email, current):
        raise ApiError(400, "Your current password is wrong.", {"current": ["Wrong password."]})
    if DEMO_EMAIL.match(request.caller.user.email):
        raise ApiError(403, "Passwords can't be changed in the demo.")
    user = accounts.set_password(AuthUser.objects.get(id=request.caller.user.id), new)
    return {"token": issue_token(user)}  # other devices are signed out; this one stays in


@endpoint(methods=("POST",))
def logout_all(request):
    u = AuthUser.objects.get(id=request.caller.user.id)
    if DEMO_EMAIL.match(u.email):  # shared demo logins: don't sign out other visitors
        return {"ok": True}
    u.token_version += 1
    u.save(update_fields=["token_version"])
    return {"ok": True}


@endpoint(methods=("POST",), auth="internal")
def forgot_password(request):
    """
    Emails a one-time reset link. Always answers the same way, so nobody can
    find out which emails have logins. Internal-only: the link's address comes
    from APP_URL or the Next.js server, never from a browser.
    """
    email = str(request.json.get("email") or "").strip().lower()
    app = (os.environ.get("APP_URL") or str(request.json.get("appUrl") or "")).rstrip("/")
    if email and not DEMO_EMAIL.match(email) and app:
        started = accounts.start_password_reset(email)
        if started:
            user, token = started
            p = Profile.objects.filter(user_id=user.id).first()
            name = (p.full_name.split(" ")[0] if p and p.full_name else "there")
            sent = alerts.send_email(
                [user.email], "Reset your UnQuyt password",
                f"Hi {name},\n\nSomeone (hopefully you) asked to reset your UnQuyt password. "
                f"Open this link within {accounts.RESET_HOURS} hour to choose a new one:\n\n"
                f"{app}/reset-password?token={token}\n\n"
                "If you didn't ask for this, ignore this email. Your password stays the same.\n\n- UnQuyt",
            )
            if not sent:
                log.warning("password reset email not sent (email isn't set up)")
    return {"ok": True}


@endpoint(methods=("POST",), auth="public")
def reset_password(request):
    token, password = need(request.json, "token", "password")
    accounts.finish_password_reset(str(token), str(password))
    return {"ok": True}


@endpoint(methods=("POST",), auth="internal")
def internal_app_error(request):
    """Errors reported by the Next.js app (server and browser) become Superadmin alerts."""
    alerts.report_error(
        source=str(request.json.get("source") or "web")[:20],
        message=str(request.json.get("message") or "Unknown error"),
        where=str(request.json.get("where") or ""),
        detail=str(request.json.get("detail") or ""),
    )
    return {"ok": True}


# ---------- validation (used by signup and Settings forms) ----------

@endpoint(methods=("GET",), auth="public")
def pincode(request):
    r = v.lookup_pincode(request.GET.get("pin", ""))
    return {"valid": r.ok, "verified": r.verified, "pincode": r.pincode, "state": r.state, "district": r.district, "error": r.error}


@endpoint(methods=("POST",), auth="user_or_internal")
def gstin(request):
    """Checks a GSTIN against the gym's state. Used when an owner adds one in Settings."""
    raw = str(request.json.get("gstin") or "")
    gym = request.caller.gym if request.caller else Gym.objects.filter(id=request.json.get("gymId")).first()
    r = v.check_gstin(raw, gym.state if gym else request.json.get("state"))
    if r.ok and gym and request.json.get("save"):
        gym.gstin, gym.gst_verified, gym.pan = r.gstin, True, r.pan
        gym.save()
    return {"valid": r.ok, "gstin": r.gstin, "error": r.error, "state": r.state}


# ---------- internal: login management for the Next.js server ----------

@endpoint(methods=("POST",), auth="internal")
def internal_create_login(request):
    email, password = need(request.json, "email", "password")
    user = accounts.create_login(email, password)
    return {"userId": str(user.id)}


@endpoint(methods=("PATCH", "DELETE"), auth="internal")
def internal_login(request, user_id):
    user = AuthUser.objects.filter(id=user_id).first()
    if not user:
        raise ApiError(404, "Login not found.")
    if DEMO_EMAIL.match(user.email) and not request.json.get("allowDemo"):
        raise ApiError(403, "Demo logins can't change.")
    if request.method == "DELETE":
        user.delete()
        return {"ok": True}
    if request.json.get("email"):
        email = str(request.json["email"]).strip().lower()
        if AuthUser.objects.filter(email=email).exclude(id=user.id).exists():
            raise ApiError(409, "This email already has an UnQuyt login.", code="email_taken")
        user.email = email
        user.save(update_fields=["email"])
    if request.json.get("password"):
        accounts.set_password(user, str(request.json["password"]))
    return {"ok": True}


@endpoint(methods=("POST",), auth="internal")
def internal_demo_session(request):
    """A session for a demo login (the demo page signs visitors in without a password)."""
    email = str(request.json.get("email") or "").lower()
    if not DEMO_EMAIL.match(email):
        raise ApiError(403, "Only demo logins.")
    user = AuthUser.objects.filter(email=email).first()
    if not user:
        raise ApiError(404, "Demo login missing.")
    return session_payload(user)
