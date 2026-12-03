export const SECURITY_QUESTIONS = [
  { id: 'first_pet', label: 'What was the name of your first pet?' },
  { id: 'first_school', label: 'What was the name of your first school?' },
  { id: 'childhood_nickname', label: 'What was your childhood nickname?' },
  { id: 'first_concert', label: 'What was the first concert you attended?' },
  { id: 'favorite_teacher', label: 'What was the surname of a favourite teacher?' },
];

export function normalizeSecurityAnswer(answer) {
  return String(answer || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}
