// Bengali numerals and rupee formatting.
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/** Replace ASCII digits 0-9 with Bengali digits ০-৯, leaving everything else untouched. */
export function toBengaliNumerals(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/** Replace Bengali digits with ASCII digits. */
export function fromBengaliNumerals(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/** Indian digit grouping (1,23,456), optionally in Bengali digits. */
export function formatNumber(value: number, bengali = false): string {
  const n = Math.round(Number.isFinite(value) ? value : 0);
  const neg = n < 0 ? '-' : '';
  const s = String(Math.abs(n));
  const grouped =
    s.length <= 3 ? s : `${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${s.slice(-3)}`;
  const out = neg + grouped;
  return bengali ? toBengaliNumerals(out) : out;
}

/** "₹ 1,234" style rupee formatting, optionally in Bengali digits ("₹ ১,২৩৪"). */
export function formatRupees(value: number, bengali = false): string {
  return `₹ ${formatNumber(value, bengali)}`;
}
