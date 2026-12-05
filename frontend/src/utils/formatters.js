const ROMAN_SEMESTERS = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
};

export const SEMESTER_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];

export function toRomanSemester(sem) {
  const num = Number(sem);
  return ROMAN_SEMESTERS[num] || (sem ? String(sem) : '');
}
