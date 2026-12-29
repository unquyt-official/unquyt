export const EXPENSE_CATEGORIES = {
  RENT: "Rent",
  SALARY: "Salaries",
  ELECTRICITY: "Electricity & water",
  EQUIPMENT: "Equipment",
  MAINTENANCE: "Repairs & cleaning",
  MARKETING: "Marketing",
  OTHER: "Other",
} as const;
export type ExpenseCategory = keyof typeof EXPENSE_CATEGORIES;
