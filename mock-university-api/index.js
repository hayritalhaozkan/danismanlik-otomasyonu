const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const fixtures = require('./data.json');
const openapiSpec = require('./openapi.json');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'UP', service: 'university-mock-api' });
});

app.get('/openapi.json', (req, res) => {
  res.json(openapiSpec);
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));

app.post('/api/v1/auth/login', (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const account = fixtures.users.find((user) => user.username === username);

  if (!account || account.password !== password) {
    return res.status(401).json({ success: false, error: 'Kullanıcı adı veya şifre hatalı.' });
  }
  if (!account.aktif) {
    return res.status(403).json({ success: false, error: 'Bu kullanıcı hesabı askıya alınmıştır.' });
  }

  const profile = account.rol === 'DANISMAN'
    ? fixtures.advisors.find((advisor) => advisor.id === account.referans_id)
    : fixtures.students.find((student) => student.id === account.referans_id);

  if (!profile) {
    return res.status(404).json({ success: false, error: 'Kullanıcı profili bulunamadı.' });
  }

  return res.json({
    success: true,
    data: {
      user: {
        user_id: account.id,
        username: account.username,
        rol: account.rol,
        referans_id: account.referans_id,
        sicil_no: account.rol === 'DANISMAN'
          ? profile.sicil_no
          : undefined,
        ad_soyad: profile.ad_soyad,
        profil: account.rol === 'DANISMAN'
          ? {
            id: profile.id,
            sicil_no: profile.sicil_no,
            unvan: profile.unvan,
            ad_soyad: profile.ad_soyad,
            eposta: profile.eposta,
            telefon: profile.telefon,
            bolum: profile.bolum
          }
          : studentWithRelations(profile)
      }
    }
  });
});

app.get('/api/v1/advisors/:sicilNo/students', (req, res) => {
  const advisorKey = req.params.sicilNo.trim();
  const advisor = /^\d{6}$/.test(advisorKey)
    ? fixtures.advisors.find((item) => item.sicil_no === advisorKey)
    : fixtures.advisors.find((item) => item.id === Number(advisorKey));
  if (!advisor) {
    return res.status(404).json({ success: false, error: 'Danışman kaydı bulunamadı.' });
  }

  const students = fixtures.students
    .filter((student) => student.danisman_id === advisor.id)
    .sort((left, right) => left.ad_soyad.localeCompare(right.ad_soyad, 'tr'))
    .map((student) => ({
      id: student.id,
      ogrenci_no: student.ogrenci_no,
      ad_soyad: student.ad_soyad,
      sinif: student.sinif,
      genel_akademik_not_ortalamasi: student.genel_akademik_not_ortalamasi,
      ogretim_turu: student.ogretim_turu,
      eposta: student.eposta,
      durum: student.durum
    }));

  return res.json({
    success: true,
    data: {
      id: advisor.id,
      sicil_no: advisor.sicil_no,
      unvan: advisor.unvan,
      ad_soyad: advisor.ad_soyad,
      eposta: advisor.eposta,
      telefon: advisor.telefon,
      bolum: advisor.bolum,
      ogrenciler: students
    }
  });
});

function studentWithRelations(student) {
  const advisor = fixtures.advisors.find((item) => item.id === student.danisman_id);
  const studentProfile = {
    id: student.id,
    danisman_id: student.danisman_id,
    ogrenci_no: student.ogrenci_no,
    ad_soyad: student.ad_soyad,
    tc_kimlik: student.tc_kimlik,
    sinif: student.sinif,
    genel_akademik_not_ortalamasi: student.genel_akademik_not_ortalamasi,
    ogretim_turu: student.ogretim_turu,
    durum: student.durum,
    kayit_tarihi: student.kayit_tarihi,
    eposta: student.eposta
  };
  if (!advisor) return studentProfile;

  return {
    ...studentProfile,
    danisman: {
      id: advisor.id,
      sicil_no: advisor.sicil_no,
      unvan: advisor.unvan,
      ad_soyad: advisor.ad_soyad,
      eposta: advisor.eposta,
      telefon: advisor.telefon
    },
    akademik_bolum: {
      ad: advisor.bolum.ad,
      kod: advisor.bolum.kod,
      fakulte: advisor.bolum.fakulte.ad
    }
  };
}

app.get('/api/v1/students/by-number/:studentNumber', (req, res) => {
  const student = fixtures.students.find(
    (item) => item.ogrenci_no === req.params.studentNumber
  );
  if (!student) {
    return res.status(404).json({ success: false, error: 'Öğrenci kaydı bulunamadı.' });
  }
  return res.json({ success: true, data: studentWithRelations(student) });
});

app.get('/api/v1/students/:studentId', (req, res) => {
  const studentId = Number(req.params.studentId);
  const student = fixtures.students.find((item) => item.id === studentId);
  if (!student) {
    return res.status(404).json({ success: false, error: 'Öğrenci kaydı bulunamadı.' });
  }
  return res.json({ success: true, data: studentWithRelations(student) });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `İstenen mock endpoint bulunamadı: ${req.method} ${req.originalUrl}`
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`University Mock API listening on port ${PORT}`);
  });
}

module.exports = { app };
