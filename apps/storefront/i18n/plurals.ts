// Lithuanian has three plural forms: 1, 21, 31… ("1 prekė"); 2–9, 22–29… ("2 prekės"); 0, 10–20, 30… ("10 prekių").
// Lithuanian plural messages list them in that order: "{n} prekė | {n} prekės | {n} prekių".
export function lithuanianPlural(choice: number): number {
    const lastDigit = choice % 10
    const lastTwoDigits = choice % 100

    if (lastDigit === 1 && lastTwoDigits !== 11) {
        return 0
    }

    return lastDigit >= 2 && (lastTwoDigits < 12 || lastTwoDigits > 19) ? 1 : 2
}
