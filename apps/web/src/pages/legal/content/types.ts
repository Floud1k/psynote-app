/** A paragraph, or a bulleted list. */
export type Block = string | { list: string[] };

export interface LegalSection {
  /** Anchor, e.g. "clients" for /privacy#clients. */
  id: string;
  title: string;
  blocks: Block[];
}

export interface LegalDoc {
  title: string;
  /** Short lead under the title. */
  lead: string;
  sections: LegalSection[];
}

export interface LegalTexts {
  privacy: LegalDoc;
  terms: LegalDoc;
  /** Cancellation and refund policy. */
  refund: LegalDoc;
  /** UI strings of the legal pages. */
  ui: {
    version: string;
    back: string;
    otherDoc: { privacy: string; terms: string; refund: string; pricing: string };
    contents: string;
  };
}
