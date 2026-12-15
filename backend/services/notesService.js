const { universityApi } = require('./universityClient');

async function getAdvisorForStudentNote(req, studentNo) {
  const advisorKey = req.user.eposta || req.user.sicil_no || req.user.referans_id;
  const advisor = await universityApi.getAdvisorWithStudents(advisorKey);
  const ownsStudent = advisor.ogrenciler.some(
    (student) => student.ogrenci_no === studentNo
  );
  if (!ownsStudent) {
    const error = new Error('Bu öğrenci danışmanınıza bağlı değil.');
    error.statusCode = 403;
    throw error;
  }
  return advisor;
}

function parseStudentNoteInput(input) {
  const noteType = typeof input?.not_turu === 'string' ? input.not_turu.trim() : '';
  const content = typeof input?.icerik === 'string' ? input.icerik.trim() : '';
  const allowedTypes = new Set(['GENEL', 'AKADEMIK', 'BURSLAR', 'GORUSME']);

  if (!allowedTypes.has(noteType) || !content || content.length > 5000) {
    const error = new Error('Not türü geçersiz veya not metni 1-5000 karakter arasında olmalıdır.');
    error.statusCode = 400;
    throw error;
  }

  return { noteType, content };
}

function parseNoteId(value) {
  const noteId = Number(value);
  if (!Number.isSafeInteger(noteId) || noteId < 1) {
    const error = new Error('Not numarası geçersiz.');
    error.statusCode = 400;
    throw error;
  }
  return noteId;
}

module.exports = {
  getAdvisorForStudentNote,
  parseStudentNoteInput,
  parseNoteId
};
