/** Gas-Umrechnung m³ → kWh (Brennwert × Zustandszahl), wie auf der Gasrechnung. */

/** Plausible Bereiche; fängt z. B. "0.9524" ab, das parseDeNumber als 9524 liest. */
export const calorificRange = { min: 5, max: 15 } as const;
export const zNumberRange = { min: 0.5, max: 1.5 } as const;

/** Einheit, in der der Arbeitspreis eines Tarifs gilt. */
export function priceUnit(meterUnit: string, kwhPerUnit: number | null): string {
  return kwhPerUnit !== null ? 'kWh' : meterUnit;
}

/** Validiert die beiden optionalen Felder; liefert Fehlermeldung oder null. */
export function conversionError(calorific: number | null, zNumber: number | null): string | null {
  if ((calorific === null) !== (zNumber === null)) {
    return 'Brennwert und Zustandszahl bitte gemeinsam angeben (oder beide leer lassen).';
  }
  if (calorific !== null && (calorific < calorificRange.min || calorific > calorificRange.max)) {
    return `Brennwert muss zwischen ${calorificRange.min} und ${calorificRange.max} kWh/m³ liegen.`;
  }
  if (zNumber !== null && (zNumber < zNumberRange.min || zNumber > zNumberRange.max)) {
    return `Zustandszahl muss zwischen 0,5 und 1,5 liegen (Komma statt Punkt verwenden).`;
  }
  return null;
}
