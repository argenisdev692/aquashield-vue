/**
 * Money input helpers. Formatters are cached by their inputs: a currency field
 * re-renders on every keystroke and `Intl` constructors load locale data.
 */
const formatters = new Map<string, Intl.NumberFormat>();

const cached = (key: string, create: () => Intl.NumberFormat): Intl.NumberFormat => {
    const hit = formatters.get(key);

    if (hit) {
        return hit;
    }

    const formatter = create();
    formatters.set(key, formatter);

    return formatter;
};

export function currencyInfo(
    locale: string,
    currency: string,
): { symbol: string; fractionDigits: number; decimalSeparator: string } {
    const money = cached(
        `currency|${locale}|${currency}`,
        () => new Intl.NumberFormat(locale, { style: 'currency', currency }),
    );
    const plain = cached(`plain|${locale}`, () => new Intl.NumberFormat(locale));

    return {
        symbol: money.formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency,
        fractionDigits: money.resolvedOptions().maximumFractionDigits ?? 2,
        decimalSeparator:
            plain.formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.',
    };
}

/** The blurred value without a symbol: the symbol lives in the input addon. */
export function formatAmount(value: number, locale: string, fractionDigits: number): string {
    return cached(
        `amount|${locale}|${fractionDigits}`,
        () =>
            new Intl.NumberFormat(locale, {
                minimumFractionDigits: fractionDigits,
                maximumFractionDigits: fractionDigits,
            }),
    ).format(value);
}

/**
 * A typed amount in major units, or null. A lone separator followed by exactly
 * three digits is grouping unless it is the locale's decimal separator.
 */
export function parseAmount(
    raw: string,
    decimalSeparator: string,
    allowNegative = false,
): number | null {
    const cleaned = raw.replace(/[^\d.,-]/g, '').trim();
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    let decimalIndex = -1;

    if (lastDot !== -1 && lastComma !== -1) {
        decimalIndex = Math.max(lastDot, lastComma);
    } else {
        const separator = lastDot !== -1 ? '.' : ',';
        const index = Math.max(lastDot, lastComma);
        const single = index !== -1 && cleaned.indexOf(separator) === index;

        if (single && (decimalSeparator === separator || cleaned.length - index - 1 !== 3)) {
            decimalIndex = index;
        }
    }

    const digits = (part: string): string => part.replace(/[.,]/g, '');
    const normalized =
        decimalIndex === -1
            ? digits(cleaned)
            : `${digits(cleaned.slice(0, decimalIndex))}.${digits(cleaned.slice(decimalIndex + 1))}`;
    const parsed = Number.parseFloat(normalized);

    if (!Number.isFinite(parsed)) {
        return null;
    }

    return allowNegative ? parsed : Math.max(0, parsed);
}
