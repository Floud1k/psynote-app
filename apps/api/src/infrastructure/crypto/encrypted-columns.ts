/**
 * Every encrypted column: [table, column, id column]. The AAD of a value is
 * "table.<column without _enc>:<row id>" (crisis_plans use the owner id).
 */
export const ENCRYPTED_COLUMNS = [
  ['clients', 'name_enc', 'id'],
  ['clients', 'contact_enc', 'id'],
  ['clients', 'request_enc', 'id'],
  ['clients', 'archive_summary_enc', 'id'],
  ['clients', 'identity_enc', 'id'],
  ['client_goals', 'text_enc', 'id'],
  ['client_notes', 'text_enc', 'id'],
  ['scale_results', 'payload_enc', 'id'],
  ['sessions', 'note_enc', 'id'],
  ['diary_entries', 'text_enc', 'id'],
  ['day_notes', 'text_enc', 'id'],
  ['supervision_records', 'text_enc', 'id'],
  ['supervision_topics', 'text_enc', 'id'],
  ['crisis_plans', 'text_enc', 'owner_id'],
  ['technique_notes', 'text_enc', 'id'],
] as const;
