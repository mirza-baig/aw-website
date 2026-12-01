/**
 * Splits a raw note string into trimmed, non-empty lines.
 */
const toNoteLines = (note?: string | null): string[] => {
  if (!note) {
    return [];
  }
  return note
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
};

/**
 * Collects the attribute-level and group-level notes for the current step,
 * de-duplicated in first-seen order.
 */
export const getStepNotes = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attribute: any
): string[] => {
  const allNotes: string[] = [...toNoteLines(attribute?.note)];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attribute?.groups?.forEach((group: any) => {
    allNotes.push(...toNoteLines(group?.note));
  });

  return [...new Set(allNotes)];
};

interface DesignStepNotesProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attribute: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
}

/** Per-step disclaimer notes rendered under the attribute body. */
export const DesignStepNotes = ({ attribute, theme }: DesignStepNotesProps) =>
  getStepNotes(attribute).map((note) => (
    <div className={theme.ctaSection.ctaSection} key={note}>
      <p className={theme.ctaSection.optionsDisclaimer}>{note}</p>
    </div>
  ));
