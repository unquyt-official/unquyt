import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/password-input";

type Props = React.ComponentProps<typeof Input> & {
  label: string;
  name: string;
  errors?: string[];
  hint?: string;
};

/** Label + input + validation message, wired for accessibility. */
export function FormField({
  label,
  name,
  errors,
  hint,
  type,
  ...inputProps
}: Props) {
  const errorId = `${name}-error`;
  const hasError = Boolean(errors?.length);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      {type === "password" ? (
        <PasswordInput
          id={name}
          name={name}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          {...inputProps}
        />
      ) : (
        <Input
          id={name}
          name={name}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          type={type}
          {...inputProps}
        />
      )}
      {hasError ? (
        <p id={errorId} className="text-destructive text-sm">
          {errors![0]}
        </p>
      ) : hint ? (
        <p className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  );
}
