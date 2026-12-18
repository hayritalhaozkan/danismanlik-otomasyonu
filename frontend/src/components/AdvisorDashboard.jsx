import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  EMPTY_ADVANCED_FILTERS,
  filterStudentsByAdvancedForm,
  filterStudentsByCustomCriteria,
  getCustomFilterFields,
  getActiveFilterChips
} from '../studentFilters.js';
import { createSingleStudentWorkbook, createStudentListWorkbook } from '../studentListExport.js';
import { createNotesCsv, createNotesWorkbook } from '../studentNotesExport.js';
import SelectField from '../SelectField.jsx';
import {
  addZimbraTemplate,
  createZimbraComposeUrl,
  deleteZimbraTemplate,
  getStudentEmailRecipients,
  updateZimbraTemplate
} from '../zimbraCompose.js';
import { AdvisorScholarshipRankingView } from '../AdminDashboard.jsx';
import AdvisorNotesPanel from '../AdvisorNotesPanel.jsx';
import { AdvisorOfficeHoursPanel } from '../OfficeHoursPanel.jsx';
import { AdvisorDocumentsPanel } from '../StudentAdvisorHub.jsx';
import { useToast } from '../ToastContext.jsx';
import { useConfirm } from '../ConfirmContext.jsx';
import { formatDateTime24 } from '../Time24Inputs.jsx';
import {
  DEFAULT_SCHOLARSHIP_CRITERIA,
  calculateScholarshipScore
} from '../scholarshipScoring.js';
import {
  formatCurrencyDisplay,
  formatCurrencyInput,
  parseCurrencyAmount
} from '../currencyFormat.js';
import {
  Award,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Mail,
  Megaphone,
  Menu,
  StickyNote,
  UsersRound,
  X
} from 'lucide-react';
import { API_BASE_URL } from '../config.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Icons, selcukLogo } from './Icons.jsx';
import StudentPrintDocument from './StudentPrintDocument.jsx';
import {
  customTextOperators,
  customNumberOperators,
  customChoiceOperators,
  customDateOperators
} from '../utils/filterOperators.js';
import {
  blockInvalidNumberKeys,
  calculateTotalSiblings,
  formatGanoInput,
  getAcademicUnitLabel,
  handleStudentFormPrint
} from '../utils/studentFormHelpers.js';
export default function AdvisorDashboard({
  onAcademicUnitChange,
  scholarshipCriteria = DEFAULT_SCHOLARSHIP_CRITERIA,
  criteriaMeta = null
}) {
  const { token, user } = useAuth();
  const [advisorData, setAdvisorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [advisorView, setAdvisorView] = useState('students');
  const [notesInitialSelected, setNotesInitialSelected] = useState([]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Filtreler
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [advancedFilters, setAdvancedFilters] = useState(EMPTY_ADVANCED_FILTERS);
  const [studentPage, setStudentPage] = useState(1);
  const studentListSectionRef = useRef(null);
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false);
  const [advancedFilterTab, setAdvancedFilterTab] = useState('academic');
  const [customFiltersOpen, setCustomFiltersOpen] = useState(false);
  const [customFilterCriteria, setCustomFilterCriteria] = useState([]);
  const [studentsExporting, setStudentsExporting] = useState(false);
  const [selectedStudentNos, setSelectedStudentNos] = useState([]);
  const [zimbraSendOpen, setZimbraSendOpen] = useState(false);
  const [selectedZimbraTemplateId, setSelectedZimbraTemplateId] = useState('');
  const [zimbraCustomTemplate, setZimbraCustomTemplate] = useState({ subject: '', body: '' });
  const toast = useToast();
  const { confirm } = useConfirm();
  const [zimbraTemplates, setZimbraTemplates] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('selcuk_zimbra_templates') || '[]');
      if (Array.isArray(saved)) return saved;
    } catch {
      // Boş şablon listesi kullanılacak.
    }
    return [];
  });
  const [draftZimbraTemplates, setDraftZimbraTemplates] = useState(() => zimbraTemplates);

  // Öğrenci Detayı / Çekmece
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [activeDrawerTab, setActiveDrawerTab] = useState('all');
  const [studentNotes, setStudentNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesExporting, setNotesExporting] = useState(false);
  const [notesError, setNotesError] = useState(null);
  const [notesExportScope, setNotesExportScope] = useState('STUDENT');
  const [notesExportFormat, setNotesExportFormat] = useState('xlsx');
  const [noteType, setNoteType] = useState('GENEL');
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState(null);

  const fetchAdvisorData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/advisors/me/students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: Danışmanlık verileri alınamadı.`);
      const data = await res.json();
      if (data.success) {
        setAdvisorData(data.data);
        onAcademicUnitChange?.('Danışmanlık Paneli');
      } else {
        throw new Error(data.error || 'Veri yüklenemedi.');
      }
    } catch (err) {
      setError(err.message);
      onAcademicUnitChange?.('Danışmanlık Paneli');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvisorData();
  }, []);

  useEffect(() => {
    if (!selectedStudent) return;

    window.scrollTo({ top: 0, behavior: 'smooth' });
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedStudent(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedStudent]);

  const fetchStudentNotes = async (studentNo) => {
    setNotesLoading(true);
    setNotesError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(studentNo)}/notes`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notları alınamadı.');
      }
      setStudentNotes(data.data);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setNotesLoading(false);
    }
  };

  const handleOpenStudentDetail = async (ogrenciNo) => {
    setDrawerLoading(true);
    setSelectedStudent({ ogrenci_no: ogrenciNo, ad_soyad: 'Yükleniyor...' });
    setActiveDrawerTab('all');
    setStudentNotes([]);
    setNotesError(null);
    setNoteContent('');
    setEditingNoteId(null);
    try {
      const res = await fetch(`${API_BASE_URL}/students/${ogrenciNo}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Öğrenci bilgileri alınamadı.');
      }
      setSelectedStudent(data.data);
      await fetchStudentNotes(ogrenciNo);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleSaveStudentNote = async (event) => {
    event.preventDefault();
    if (!selectedStudent) return;
    setNotesSaving(true);
    setNotesError(null);
    const notesUrl = `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(selectedStudent.ogrenci_no)}/notes`;
    const isEditing = editingNoteId !== null;

    try {
      const res = await fetch(
        isEditing ? `${notesUrl}/${editingNoteId}` : notesUrl,
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ not_turu: noteType, icerik: noteContent })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notu kaydedilemedi.');
      }
      setStudentNotes((current) => (
        isEditing
          ? current.map((note) => note.id === data.data.id ? data.data : note)
          : [data.data, ...current]
      ));
      setNoteContent('');
      setNoteType('GENEL');
      setEditingNoteId(null);
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setNotesSaving(false);
    }
  };

  const handleDeleteStudentNote = async (noteId) => {
    if (!selectedStudent) return;
    const confirmed = await confirm({
      title: 'Danışman Notunu Sil',
      message: 'Bu danışman notunu silmek istiyor musunuz?',
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
      tone: 'danger'
    });
    if (!confirmed) return;
    setNotesSaving(true);
    setNotesError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(selectedStudent.ogrenci_no)}/notes/${noteId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Danışman notu silinemedi.');
      }
      setStudentNotes((current) => current.filter((note) => note.id !== noteId));
      if (editingNoteId === noteId) {
        setEditingNoteId(null);
        setNoteContent('');
        setNoteType('GENEL');
      }
    } catch (err) {
      setNotesError(err.message);
    } finally {
      setNotesSaving(false);
    }
  };

  const handleExportStudentNotes = async () => {
    if (!selectedStudent) return;
    setNotesExporting(true);
    setNotesError(null);
    try {
      const students = notesExportScope === 'ALL'
        ? advisorData?.ogrenciler || []
        : [selectedStudent];
      const studentsByNo = new Map(
        students.map((student) => [student.ogrenci_no, student])
      );
      let notesToExport = studentNotes;

      if (notesExportScope === 'ALL') {
        notesToExport = (await Promise.all(students.map(async (student) => {
          const res = await fetch(
            `${API_BASE_URL}/advisors/me/students/${encodeURIComponent(student.ogrenci_no)}/notes`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.error || `${student.ad_soyad} için notlar alınamadı.`);
          }
          return data.data;
        }))).flat();
      }

      const fileContent = notesExportFormat === 'csv'
        ? createNotesCsv(notesToExport, studentsByNo)
        : await createNotesWorkbook(notesToExport, studentsByNo);
      const mimeType = notesExportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const fileName = notesExportScope === 'ALL'
        ? 'danisman-notlari'
        : `${selectedStudent.ogrenci_no}-danisman-notlari`;
      const blob = new Blob([fileContent], { type: mimeType });
      const fileUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `${fileName}.${notesExportFormat}`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setNotesError(err.message || 'Danışman notları dışa aktarılamadı.');
    } finally {
      setNotesExporting(false);
    }
  };

  const handleExportStudentsList = async (studentsList, filePrefix = 'ogrenci-filtre-sonuclari') => {
    setStudentsExporting(true);
    setError(null);
    try {
      const workbookBytes = await createStudentListWorkbook(studentsList, scholarshipCriteria);
      const fileUrl = window.URL.createObjectURL(new Blob([workbookBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `${filePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setError(err.message || 'Öğrenciler dışa aktarılamadı.');
    } finally {
      setStudentsExporting(false);
    }
  };

  const handleExportFilteredStudents = () => handleExportStudentsList(
    selectedStudents.length > 0 ? selectedStudents : filteredStudents,
    selectedStudents.length > 0 ? 'secilen-ogrenciler' : 'ogrenci-listesi'
  );

  const handleExportSingleStudent = async () => {
    if (!selectedStudent) return;
    setStudentsExporting(true);
    setError(null);
    try {
      const workbookBytes = await createSingleStudentWorkbook(selectedStudent, scholarshipCriteria, studentNotes);
      const fileUrl = window.URL.createObjectURL(new Blob([workbookBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const downloadLink = document.createElement('a');
      downloadLink.href = fileUrl;
      downloadLink.download = `${selectedStudent.ogrenci_no}-bilgi-formu.xlsx`;
      document.body.append(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(fileUrl), 0);
    } catch (err) {
      setError(err.message || 'Öğrenci formu Excel olarak dışa aktarılamadı.');
    } finally {
      setStudentsExporting(false);
    }
  };

  const updateAdvancedFilterField = (field, value) => {
    setAdvancedFilters((current) => ({ ...current, [field]: value }));
  };

  const removeAdvancedFilterKeys = (keys) => {
    setAdvancedFilters((current) => {
      const next = { ...current };
      keys.forEach((key) => {
        next[key] = '';
      });
      return next;
    });
  };

  const clearStudentFilters = () => {
    setSearchTerm('');
    setClassFilter('ALL');
    setStatusFilter('ALL');
    setAdvancedFilters(EMPTY_ADVANCED_FILTERS);
    setCustomFilterCriteria([]);
  };

  const addCustomFilter = () => {
    const firstField = customFilterFields[0];
    if (!firstField) return;
    setCustomFilterCriteria((current) => [
      ...current,
      { id: `${Date.now()}-${current.length}`, field: firstField.key, operator: 'contains', value: '', secondValue: '' }
    ]);
  };

  const updateCustomFilter = (id, patch) => {
    setCustomFilterCriteria((current) => current.map((criterion) => (
      criterion.id === id ? { ...criterion, ...patch } : criterion
    )));
  };

  const removeCustomFilter = (id) => {
    setCustomFilterCriteria((current) => current.filter((criterion) => criterion.id !== id));
  };

  const persistZimbraTemplates = (nextTemplates) => {
    setZimbraTemplates(nextTemplates);
    localStorage.setItem('selcuk_zimbra_templates', JSON.stringify(nextTemplates));
  };

  const addZimbraTemplateRow = () => {
    setDraftZimbraTemplates((prev) =>
      addZimbraTemplate(prev, `Yeni şablon ${prev.length + 1}`, '', '')
    );
  };

  const editZimbraTemplate = (templateId, patch) => {
    setDraftZimbraTemplates((prev) => updateZimbraTemplate(prev, templateId, patch));
  };

  const removeZimbraTemplateRow = (templateId) => {
    setDraftZimbraTemplates((prev) => deleteZimbraTemplate(prev, templateId));
  };

  const handleSaveZimbraTemplates = (event) => {
    event.preventDefault();
    const emptyNameIndex = draftZimbraTemplates.findIndex((item) => !String(item.name || '').trim());
    if (emptyNameIndex !== -1) {
      toast.showError(`${emptyNameIndex + 1}. şablonun adı boş bırakılamaz.`);
      return;
    }
    const cleaned = draftZimbraTemplates.map((item) => ({
      ...item,
      name: String(item.name || '').trim(),
      subject: String(item.subject || ''),
      body: String(item.body || '')
    }));
    setDraftZimbraTemplates(cleaned);
    persistZimbraTemplates(cleaned);
    if (selectedZimbraTemplateId && !cleaned.some((item) => item.id === selectedZimbraTemplateId)) {
      setSelectedZimbraTemplateId('');
    }
    toast.showSuccess('E-posta şablonlarınız başarıyla kaydedildi.');
  };

  const activeAdvancedFilterChips = useMemo(
    () => getActiveFilterChips(advancedFilters),
    [advancedFilters]
  );

  const customFilterFields = useMemo(
    () => getCustomFilterFields(advisorData?.ogrenciler || []),
    [advisorData]
  );

  // İstatistiksel Özet Hesaplamaları
  const stats = useMemo(() => {
    const list = advisorData?.ogrenciler || [];
    const total = list.length;
    const graduationEligible = list.filter((student) => student.mezun_olabilir).length;
    const specialNeeds = list.filter(
      (s) => (s.engel_durumu && s.engel_durumu !== 'YOK') || (s.kronik_hastalik_durumu && s.kronik_hastalik_durumu !== 'YOK')
    ).length;
    const scholarshipCount = list.filter((s) => s.burs_aliyor_mu === 'EVET').length;

    return { total, graduationEligible, specialNeeds, scholarshipCount };
  }, [advisorData]);

  // Filtreleme Mantığı
  const filteredStudents = useMemo(() => {
    if (!advisorData?.ogrenciler) return [];
    const basicFilteredStudents = advisorData.ogrenciler.filter((std) => {
      const term = searchTerm.toLowerCase().trim();
      const matchSearch =
        !term ||
        std.ad_soyad?.toLowerCase().includes(term) ||
        std.ogrenci_no?.toLowerCase().includes(term);

      const matchClass = classFilter === 'ALL' || std.sinif?.toString() === classFilter;
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'SPECIAL' &&
          ((std.engel_durumu && std.engel_durumu !== 'YOK') ||
            (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK')));

      return matchSearch && matchClass && matchStatus;
    });
    const advancedFilteredStudents = filterStudentsByAdvancedForm(
      basicFilteredStudents,
      advancedFilters,
      scholarshipCriteria
    );
    return filterStudentsByCustomCriteria(advancedFilteredStudents, customFilterCriteria);
  }, [advisorData, searchTerm, classFilter, statusFilter, advancedFilters, scholarshipCriteria, customFilterCriteria]);

  const studentsPerPage = 20;
  const studentPageCount = Math.max(1, Math.ceil(filteredStudents.length / studentsPerPage));
  const currentStudentPage = Math.min(studentPage, studentPageCount);
  const paginatedStudents = filteredStudents.slice(
    (currentStudentPage - 1) * studentsPerPage,
    currentStudentPage * studentsPerPage
  );
  const firstStudentIndex = filteredStudents.length === 0
    ? 0
    : (currentStudentPage - 1) * studentsPerPage + 1;
  const lastStudentIndex = Math.min(currentStudentPage * studentsPerPage, filteredStudents.length);

  useEffect(() => {
    setStudentPage(1);
  }, [filteredStudents]);

  const allVisibleStudentsSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((student) => selectedStudentNos.includes(student.ogrenci_no));
  const selectedStudents = useMemo(
    () => (advisorData?.ogrenciler || []).filter((student) =>
      selectedStudentNos.includes(student.ogrenci_no)
    ),
    [advisorData, selectedStudentNos]
  );
  const selectedRecipientEmails = useMemo(
    () => getStudentEmailRecipients(selectedStudents.map((student) => student.ogrenci_no)),
    [selectedStudents]
  );

  const toggleStudentSelection = (studentNo) => {
    setSelectedStudentNos((current) =>
      current.includes(studentNo)
        ? current.filter((selectedNo) => selectedNo !== studentNo)
        : [...current, studentNo]
    );
  };

  const toggleVisibleStudents = () => {
    const visibleStudentNos = filteredStudents.map((student) => student.ogrenci_no);
    setSelectedStudentNos((current) => {
      const selectedNos = new Set(current);
      if (visibleStudentNos.every((studentNo) => selectedNos.has(studentNo))) {
        visibleStudentNos.forEach((studentNo) => selectedNos.delete(studentNo));
      } else {
        visibleStudentNos.forEach((studentNo) => selectedNos.add(studentNo));
      }
      return [...selectedNos];
    });
  };

  const changeStudentPage = (nextPage) => {
    setStudentPage(nextPage);
    studentListSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin"></div>
        <div className="text-base font-medium text-[#666666]">Danışmanlık verileri yükleniyor...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1480px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="bg-red-50 border border-red-200 rounded-md p-6 text-center space-y-3">
          <Icons.AlertCircle className="w-8 h-8 mx-auto text-red-600" />
          <h2 className="text-lg font-bold text-red-800">Veriler Yüklenirken Bir Hata Oluştu</h2>
          <p className="text-sm text-red-600 leading-relaxed">{error}</p>
          <button
            onClick={fetchAdvisorData}
            className="px-5 py-2 bg-[#003366] text-white text-sm font-semibold rounded hover:bg-[#002244] transition-colors"
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`student-portal-container w-full ${selectedStudent
      ? 'h-full min-h-0 max-w-none flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 sm:p-6 lg:p-8'
      : 'h-full min-h-0 max-w-none flex-1 overflow-hidden py-0 space-y-0'}`}>
      {selectedStudent && !drawerLoading && (
        <StudentPrintDocument formData={selectedStudent} />
      )}
      {!selectedStudent && (
        <article className="student-print-document" aria-hidden="true">
          <header className="student-print-header">
            <img src={selcukLogo} alt="" />
            <div className="student-print-institution">
              <strong>T.C.</strong>
              <strong>SELÇUK ÜNİVERSİTESİ</strong>
              <strong>ÖĞRENCİ DANIŞMANLIK LİSTESİ</strong>
            </div>
            <table className="student-print-meta">
              <tbody>
                <tr><th>Danışman</th><td>{advisorData?.ad_soyad || '—'}</td></tr>
                <tr><th>Tarih</th><td>{new Date().toLocaleDateString('tr-TR')}</td></tr>
                <tr><th>Öğrenci Sayısı</th><td>{(selectedStudents.length > 0 ? selectedStudents : filteredStudents).length}</td></tr>
              </tbody>
            </table>
          </header>

          <table className="student-print-table">
            <thead>
              <tr>
                <th>#</th>
                <th>ÖĞRENCİ NO</th>
                <th>AD SOYAD</th>
                <th>SINIF</th>
                <th>GANO</th>
                <th>CEP TEL</th>
                <th>E-POSTA</th>
                <th>İKAMET</th>
                <th>AİLE İLİ</th>
                <th>BURS</th>
                <th>PUAN</th>
              </tr>
            </thead>
            <tbody>
              {(selectedStudents.length > 0 ? selectedStudents : filteredStudents).map((std, idx) => {
                const score = calculateScholarshipScore(std, scholarshipCriteria);
                return (
                  <tr key={std.ogrenci_no}>
                    <td>{idx + 1}</td>
                    <td>{std.ogrenci_no}</td>
                    <td>{std.ad_soyad}</td>
                    <td>{std.sinif}</td>
                    <td>{std.gano ?? '—'}</td>
                    <td>{std.cep_tel || '—'}</td>
                    <td>{std.eposta || '—'}</td>
                    <td>{std.ikamet_turu || '—'}</td>
                    <td>{std.aile_ili || '—'}</td>
                    <td>{std.burs_aliyor_mu || 'HAYIR'}</td>
                    <td>{score.toplam}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </article>
      )}
      {!selectedStudent && (
        <>
          {isMobileSidebarOpen && (
            <button
              type="button"
              aria-label="Menüyü kapat"
              onClick={() => setIsMobileSidebarOpen(false)}
              className="fixed inset-0 top-[76px] z-20 bg-slate-950/35 backdrop-blur-[1px] lg:hidden"
            />
          )}
          <div className="advisor-dashboard-shell flex h-full min-h-0 min-w-0 items-stretch overflow-hidden">
          <aside id="advisor-dashboard-sidebar" className={`fixed left-0 top-[76px] z-30 flex h-[calc(100dvh-76px)] w-[min(84vw,280px)] flex-col overflow-y-auto border-r border-slate-200 bg-white p-3 shadow-xl transition-[transform,width] duration-200 ease-out lg:static lg:h-full lg:shrink-0 lg:shadow-none ${
            isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } ${isSidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[240px]'}`}>
            <div className={`flex justify-end ${isSidebarCollapsed ? 'lg:justify-center' : ''}`}>
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                aria-label="Menüyü kapat"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#003366] lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
                aria-label={isSidebarCollapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
                aria-expanded={!isSidebarCollapsed}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#003366] lg:flex"
              >
                {isSidebarCollapsed
                  ? <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            <nav aria-label="Danışman paneli" className="mt-2 flex flex-col gap-1.5 pb-1">
              {[
                { id: 'students', label: 'Öğrenciler', Icon: UsersRound },
                { id: 'office_hours', label: 'Görüşme Saatleri', Icon: CalendarClock },
                { id: 'documents', label: 'Duyurular', Icon: Megaphone },
                { id: 'email_templates', label: 'E-posta Şablonları', Icon: Mail },
                { id: 'notes', label: 'Danışman Notları', Icon: StickyNote },
                { id: 'scholarship', label: 'Burs Puan Sıralaması', Icon: Award }
              ].map(({ id, label, Icon, count }) => {
                const isActive = advisorView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    title={isSidebarCollapsed ? label : undefined}
                    onClick={() => {
                      if (id === 'notes') setNotesInitialSelected(selectedStudentNos);
                      setAdvisorView(id);
                      setIsMobileSidebarOpen(false);
                    }}
                    className={`group flex min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C] focus-visible:ring-offset-2 ${
                      isSidebarCollapsed ? 'lg:justify-center lg:px-0' : ''
                    } ${
                      isActive
                        ? 'border-[#F2C94C] bg-[#FFF7D6] text-[#003366] shadow-sm'
                        : 'border-transparent bg-white text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-[#003366]'
                    }`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-[#003366]'
                    }`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className={`min-w-0 flex-1 truncate ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>{label}</span>
                    {count !== undefined && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isActive ? 'bg-white text-[#003366]' : 'bg-slate-100 text-slate-500'
                      } ${isSidebarCollapsed ? 'lg:hidden' : ''}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
          <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8">
            <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-expanded={isMobileSidebarOpen}
                aria-controls="advisor-dashboard-sidebar"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#003366] shadow-sm transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C94C]"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
                Menü
              </button>
              <span className="truncate text-xs font-semibold text-slate-500">
                {advisorView === 'students' ? 'Öğrenciler'
                  : advisorView === 'office_hours' ? 'Görüşme Saatleri'
                    : advisorView === 'documents' ? 'Duyurular'
                      : advisorView === 'email_templates' ? 'E-posta Şablonları'
                        : advisorView === 'notes' ? 'Danışman Notları'
                          : 'Burs Puan Sıralaması'}
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 sm:gap-5">
      {!selectedStudent && advisorView === 'scholarship' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorScholarshipRankingView
            students={advisorData?.ogrenciler || []}
            criteria={scholarshipCriteria}
            meta={criteriaMeta}
            onOpenStudent={(studentNo) => {
              setAdvisorView('students');
              handleOpenStudentDetail(studentNo);
            }}
            onExport={(rankedList) => handleExportStudentsList(rankedList, 'burs-puan-siralamasi')}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'email_templates' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <form onSubmit={handleSaveZimbraTemplates} className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-[#003366] sm:text-lg">E-posta Şablonları</h2>
                <p className="text-xs text-slate-600">
                  Öğrencilere göndereceğiniz e-posta şablonlarını oluşturabilir, güncelleyebilir ve silebilirsiniz.
                </p>
              </div>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-3">
              {draftZimbraTemplates.length === 0 ? (
                <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7D6] text-[#8A6A00]">
                    <Mail className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-700">Henüz e-posta şablonu eklenmedi</p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    Yeni bir şablon ekleyerek öğrencilerinize göndereceğiniz mesajları kaydedebilirsiniz.
                  </p>
                </div>
              ) : (
                <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-1">
                  {draftZimbraTemplates.map((template) => (
                    <div
                      key={template.id}
                      className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 lg:grid-cols-12 lg:items-start"
                    >
                      <div className="lg:col-span-3">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Şablon Adı</label>
                        <input
                          value={template.name}
                          onChange={(event) => editZimbraTemplate(template.id, { name: event.target.value })}
                          placeholder="Örn: Staj Bilgilendirme"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                        />
                      </div>
                      <div className="lg:col-span-3">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Konu</label>
                        <input
                          value={template.subject}
                          onChange={(event) => editZimbraTemplate(template.id, { subject: event.target.value })}
                          placeholder="E-posta konusu"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                        />
                      </div>
                      <div className="lg:col-span-5">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Mesaj Metni</label>
                        <textarea
                          rows={3}
                          value={template.body}
                          onChange={(event) => editZimbraTemplate(template.id, { body: event.target.value })}
                          placeholder="Mesaj içeriği..."
                          className="w-full resize-y rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                        />
                      </div>
                      <div className="flex justify-end lg:col-span-1 lg:pt-5">
                        <button
                          type="button"
                          onClick={() => removeZimbraTemplateRow(template.id)}
                          aria-label="Şablonu sil"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                        >
                          Sil
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={addZimbraTemplateRow}
                  className="rounded-lg border border-[#003366] bg-white px-3.5 py-2 text-xs font-semibold text-[#003366] hover:bg-blue-50"
                >
                  + Şablon Ekle
                </button>

                <button
                  type="submit"
                  className="rounded-lg bg-[#003366] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#002244]"
                >
                  Şablonları Kaydet
                </button>
              </div>
            </div>
          </form>
        </section>
      )}
      {!selectedStudent && advisorView === 'notes' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorNotesPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            students={advisorData?.ogrenciler || []}
            initialSelectedStudentNos={notesInitialSelected}
            onOpenStudent={(studentNo) => {
              setAdvisorView('students');
              handleOpenStudentDetail(studentNo);
            }}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'documents' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorDocumentsPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            students={advisorData?.ogrenciler || []}
            onOpenStudent={(studentNo) => {
              setAdvisorView('students');
              handleOpenStudentDetail(studentNo);
            }}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'office_hours' && (
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <AdvisorOfficeHoursPanel
            token={token}
            apiBaseUrl={API_BASE_URL}
            advisorName={advisorData?.ad_soyad || user?.ad_soyad || ''}
            advisorEmail={advisorData?.eposta || user?.eposta || user?.username || ''}
          />
        </section>
      )}
      {!selectedStudent && advisorView === 'students' && (
      <>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-[#F2C94C]/70 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Danışmanlığınızdaki öğrenciler</div>
            <div className="mt-1 text-2xl font-bold text-[#003366]">{stats.total}</div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.Users className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Mezuniyet durumu</div>
            <div className="mt-1 space-y-0.5 text-xs font-semibold text-slate-700">
              <div><span className="text-[#003366]">{stats.graduationEligible}</span> Mezuniyete uygun</div>
            </div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.GraduationCap className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Sağlık ve özel durum</div>
            <div className="mt-1 text-2xl font-bold text-[#003366]">{stats.specialNeeds}</div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.Heart className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Burs alan öğrenciler</div>
            <div className="mt-1 text-2xl font-bold text-[#003366]">{stats.scholarshipCount}</div>
          </div>
          <div className="rounded-xl bg-[#FFF7D6] p-2.5 text-[#6B5300]">
            <Icons.CheckCircle className="h-5 w-5" />
          </div>
        </div>
      </div>

      <section ref={studentListSectionRef} className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="shrink-0 space-y-4 border-b border-slate-100 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Öğrenciler</h2>
              <p className="mt-1 text-sm text-slate-500">Öğrenci bilgilerini ve formlarını buradan görüntüleyin.</p>
            </div>
            <button
              type="button"
              onClick={fetchAdvisorData}
              title="Listeyi yenile"
              aria-label="Öğrenci listesini yenile"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFF7D6]"
            >
              <Icons.RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(240px,1fr)_auto]">
            <div className="relative">
              <Icons.Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ad veya öğrenci numarasıyla ara"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#F2C94C] focus:bg-white focus:ring-2 focus:ring-[#F2C94C]/30"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <SelectField
                aria-label="Sınıfa göre filtrele"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="min-w-0"
              >
                <option value="ALL">Tüm sınıflar</option>
                {['1', '2', '3', '4'].map((cls) => <option key={cls} value={cls}>{cls}. Sınıf</option>)}
              </SelectField>
              <SelectField
                aria-label="Özel duruma göre filtrele"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-w-0"
                wrapperClassName="sm:col-span-2 lg:col-span-1"
              >
                <option value="ALL">Tüm durumlar</option>
                <option value="SPECIAL">Sağlık / engel bildirimi olanlar</option>
              </SelectField>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70">
            <button
              type="button"
              aria-expanded={advancedFiltersOpen}
              onClick={() => setAdvancedFiltersOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-100/60"
            >
              <span className="flex items-center gap-2">
                <svg className={`h-4 w-4 shrink-0 text-[#003366] transition-transform ${advancedFiltersOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
                <span className="text-sm font-semibold text-[#003366]">Gelişmiş filtreler</span>
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${activeAdvancedFilterChips.length > 0 || customFilterCriteria.length > 0 ? 'bg-[#FFF7D6] text-[#6B5300]' : 'bg-white text-slate-600 border border-slate-200'}`}>
                {activeAdvancedFilterChips.length + customFilterCriteria.length} etkin
              </span>
            </button>

            {customFiltersOpen && (
              <div className="space-y-2 border-t border-slate-200 bg-white px-4 py-3">
                {customFilterCriteria.length === 0 ? (
                  <p className="text-xs text-slate-500">Alan, koşul ve değer seçerek öğrencileri daraltın.</p>
                ) : customFilterCriteria.map((criterion) => {
                  const field = customFilterFields.find((item) => item.key === criterion.field) || customFilterFields[0];
                  const operators =
                    field?.type === 'number' ? customNumberOperators :
                    field?.type === 'date' ? customDateOperators :
                    field?.type === 'choice' || field?.type === 'boolean' ? customChoiceOperators :
                    customTextOperators;
                  const needsValue = !['is_empty', 'is_not_empty'].includes(criterion.operator);

                  return (
                    <div key={criterion.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 md:grid-cols-[1fr_0.8fr_1fr_auto]">
                      <SelectField
                        aria-label="Özel filtre alanı"
                        value={criterion.field}
                        onChange={(e) => {
                          const nextField = customFilterFields.find((item) => item.key === e.target.value);
                          const nextOperator = nextField?.type === 'number' || nextField?.type === 'date' || nextField?.type === 'choice' || nextField?.type === 'boolean'
                            ? 'equals'
                            : 'contains';
                          updateCustomFilter(criterion.id, { field: e.target.value, operator: nextOperator, value: '', secondValue: '' });
                        }}
                      >
                        {customFilterFields.map((item) => (
                          <option key={item.key} value={item.key}>{item.label}</option>
                        ))}
                      </SelectField>
                      <SelectField
                        aria-label="Özel filtre koşulu"
                        value={criterion.operator}
                        onChange={(e) => updateCustomFilter(criterion.id, { operator: e.target.value, secondValue: '' })}
                      >
                        {operators.map((operator) => (
                          <option key={operator.value} value={operator.value}>{operator.label}</option>
                        ))}
                      </SelectField>
                      {needsValue && (
                        field?.type === 'choice' ? (
                          <SelectField value={criterion.value} onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}>
                            <option value="">Seçin</option>
                            {field.options.map((option) => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </SelectField>
                        ) : field?.type === 'boolean' ? (
                          <SelectField value={criterion.value} onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}>
                            <option value="">Seçin</option>
                            <option value="EVET">Evet</option>
                            <option value="HAYIR">Hayır</option>
                          </SelectField>
                        ) : (
                          <input
                            type={field?.type === 'number' ? 'number' : field?.type === 'date' ? 'date' : 'text'}
                            value={criterion.value}
                            onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                            placeholder={field?.type === 'number' ? 'Değer' : field?.type === 'date' ? 'Tarih' : 'Örn. bil'}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                          />
                        )
                      )}
                      <button
                        type="button"
                        aria-label="Bu özel filtreyi kaldır"
                        onClick={() => removeCustomFilter(criterion.id)}
                        className="justify-self-end rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-red-200 hover:text-red-700"
                      >
                        Sil
                      </button>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between gap-2">
                  <button type="button" onClick={addCustomFilter} className="rounded-lg border border-[#003366] px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50">
                    + Filtre ekle
                  </button>
                  {customFilterCriteria.length > 0 && (
                    <button type="button" onClick={() => setCustomFilterCriteria([])} className="text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-red-700">
                      Tümünü temizle
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeAdvancedFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 bg-white/80 px-4 py-2">
                {activeAdvancedFilterChips.map((chip) => (
                  <span
                    key={chip.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C94C]/80 bg-[#FFFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#003366]"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      aria-label={`${chip.label} filtresini kaldır`}
                      onClick={() => removeAdvancedFilterKeys(chip.keys)}
                      className="rounded-full text-slate-400 transition-colors hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setAdvancedFilters(EMPTY_ADVANCED_FILTERS)}
                  className="ml-1 text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-red-700"
                >
                  Temizle
                </button>
              </div>
            )}

            {advancedFiltersOpen && (
              <div className="space-y-3 border-t border-slate-200 bg-white px-4 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                    {[
                      { id: 'academic', label: 'Akademik' },
                      { id: 'personal', label: 'Kişisel & Sağlık' },
                      { id: 'family', label: 'Aile & Destekler' },
                      { id: 'custom', label: 'Özel' }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAdvancedFilterTab(tab.id)}
                        className={`rounded-md px-3 py-1.5 transition-colors ${advancedFilterTab === tab.id
                          ? 'bg-white text-[#003366] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeAdvancedFilterChips.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAdvancedFilters(EMPTY_ADVANCED_FILTERS)}
                        className="text-xs font-semibold text-slate-500 hover:text-red-700"
                      >
                        Temizle
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAdvancedFiltersOpen(false)}
                      className="rounded-lg bg-[#003366] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#002244]"
                    >
                      Kapat
                    </button>
                  </div>
                </div>

                {advancedFilterTab === 'academic' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">GANO</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          inputMode="decimal"
                          maxLength={4}
                          value={advancedFilters.ganoMin}
                          onChange={(e) => updateAdvancedFilterField('ganoMin', formatGanoInput(e.target.value, advancedFilters.ganoMin))}
                          placeholder="Min (0.00)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="text"
                          inputMode="decimal"
                          maxLength={4}
                          value={advancedFilters.ganoMax}
                          onChange={(e) => updateAdvancedFilterField('ganoMax', formatGanoInput(e.target.value, advancedFilters.ganoMax))}
                          placeholder="Max (4.00)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Burs Puanı</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="150"
                          value={advancedFilters.bursPuaniMin}
                          onChange={(e) => updateAdvancedFilterField('bursPuaniMin', e.target.value)}
                          placeholder="Min (70)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="number"
                          min="0"
                          max="150"
                          value={advancedFilters.bursPuaniMax}
                          onChange={(e) => updateAdvancedFilterField('bursPuaniMax', e.target.value)}
                          placeholder="Max"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Öğretim Türü</span>
                      <SelectField
                        value={advancedFilters.ogretimTuru}
                        onChange={(e) => updateAdvancedFilterField('ogretimTuru', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="N.Ö.">N.Ö.</option>
                        <option value="İ.Ö.">İ.Ö.</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Mezuniyet</span>
                      <SelectField
                        value={advancedFilters.mezunOlabilir}
                        onChange={(e) => updateAdvancedFilterField('mezunOlabilir', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Mezun olabilir</option>
                        <option value="HAYIR">Devam</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Uyruk</span>
                      <input
                        type="text"
                        value={advancedFilters.uyruk}
                        onChange={(e) => updateAdvancedFilterField('uyruk', e.target.value)}
                        placeholder="T.C."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Önceki Okul</span>
                      <input
                        type="text"
                        value={advancedFilters.oncekiOkul}
                        onChange={(e) => updateAdvancedFilterField('oncekiOkul', e.target.value)}
                        placeholder="Okul adı"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                {advancedFilterTab === 'personal' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">İkametgah</span>
                      <SelectField
                        value={advancedFilters.ikametTuru}
                        onChange={(e) => updateAdvancedFilterField('ikametTuru', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="Ev">Ev</option>
                        <option value="KYK Yurdu">KYK Yurdu</option>
                        <option value="Özel Yurt">Özel Yurt</option>
                        <option value="Ailesiyle">Ailesiyle</option>
                        <option value="Diğer">Diğer</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Kan Grubu</span>
                      <SelectField
                        value={advancedFilters.kanGrubu}
                        onChange={(e) => updateAdvancedFilterField('kanGrubu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        {['A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-', '0 Rh+', '0 Rh-'].map((bg) => (
                          <option key={bg} value={bg}>{bg}</option>
                        ))}
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Doğum Yeri</span>
                      <input
                        type="text"
                        value={advancedFilters.dogumYeri}
                        onChange={(e) => updateAdvancedFilterField('dogumYeri', e.target.value)}
                        placeholder="İl"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Aile İli</span>
                      <input
                        type="text"
                        value={advancedFilters.aileIli}
                        onChange={(e) => updateAdvancedFilterField('aileIli', e.target.value)}
                        placeholder="İl"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                      />
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Engel Durumu</span>
                      <SelectField
                        value={advancedFilters.engelDurumu}
                        onChange={(e) => updateAdvancedFilterField('engelDurumu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="BELGELI">Resmi Engelli (Belgeli)</option>
                        <option value="BELGESIZ">Gayrı Resmi Engelli (Belgesiz)</option>
                        <option value="VAR">Engel Var (Tümü)</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Kronik Hastalık</span>
                      <SelectField
                        value={advancedFilters.kronikHastalik}
                        onChange={(e) => updateAdvancedFilterField('kronikHastalik', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="VAR">Var</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Şehit / Gazi</span>
                      <SelectField
                        value={advancedFilters.sehitGazi}
                        onChange={(e) => updateAdvancedFilterField('sehitGazi', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Evet</option>
                        <option value="HAYIR">Hayır</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Yetiştirme Yurdu</span>
                      <SelectField
                        value={advancedFilters.yetistirmeYurdu}
                        onChange={(e) => updateAdvancedFilterField('yetistirmeYurdu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Evet</option>
                        <option value="HAYIR">Hayır</option>
                      </SelectField>
                    </div>
                  </div>
                )}

                {advancedFilterTab === 'family' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Anne-Baba</span>
                      <SelectField
                        value={advancedFilters.anneBabaDurumu}
                        onChange={(e) => updateAdvancedFilterField('anneBabaDurumu', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="BİRLİKTE">Birlikte</option>
                        <option value="BOŞANMIŞ">Boşanmış</option>
                        <option value="AYRI">Ayrı</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Ailede Engelli</span>
                      <SelectField
                        value={advancedFilters.ailedeEngelli}
                        onChange={(e) => updateAdvancedFilterField('ailedeEngelli', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="VAR">Var</option>
                        <option value="YOK">Yok</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Aile Geliri (TL)</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={formatCurrencyInput(advancedFilters.aileGelirMin)}
                          onKeyDown={blockInvalidNumberKeys}
                          onChange={(e) => {
                            const parsed = parseCurrencyAmount(e.target.value);
                            updateAdvancedFilterField('aileGelirMin', parsed === '' ? '' : String(parsed));
                          }}
                          placeholder="Min (örn. 15.000)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={formatCurrencyInput(advancedFilters.aileGelirMax)}
                          onKeyDown={blockInvalidNumberKeys}
                          onChange={(e) => {
                            const parsed = parseCurrencyAmount(e.target.value);
                            updateAdvancedFilterField('aileGelirMax', parsed === '' ? '' : String(parsed));
                          }}
                          placeholder="Max (örn. 50.000)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Oturduğu Ev</span>
                      <SelectField
                        value={advancedFilters.aileOturduguEv}
                        onChange={(e) => updateAdvancedFilterField('aileOturduguEv', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="KENDİ EVİ">Kendi Evi</option>
                        <option value="KREDİ ÖDEMELİ KENDİ EVİ">Kredi Ödemeli</option>
                        <option value="KİRA">Kira</option>
                        <option value="LOJMAN">Lojman</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Kardeş Sayısı</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={advancedFilters.kardesMin}
                          onChange={(e) => updateAdvancedFilterField('kardesMin', e.target.value)}
                          placeholder="Min"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                        <input
                          type="number"
                          min="0"
                          max="20"
                          value={advancedFilters.kardesMax}
                          onChange={(e) => updateAdvancedFilterField('kardesMax', e.target.value)}
                          placeholder="Max"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-[#003366] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Burs</span>
                      <SelectField
                        value={advancedFilters.burs}
                        onChange={(e) => updateAdvancedFilterField('burs', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Alıyor</option>
                        <option value="HAYIR">Almıyor</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Öğrenim Kredisi</span>
                      <SelectField
                        value={advancedFilters.ogrenimKredisi}
                        onChange={(e) => updateAdvancedFilterField('ogrenimKredisi', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Alıyor</option>
                        <option value="HAYIR">Almıyor</option>
                      </SelectField>
                    </div>

                    <div>
                      <span className="mb-1 block text-xs font-medium text-slate-600">Çalışma</span>
                      <SelectField
                        value={advancedFilters.calisiyor}
                        onChange={(e) => updateAdvancedFilterField('calisiyor', e.target.value)}
                      >
                        <option value="">Tümü</option>
                        <option value="EVET">Çalışıyor</option>
                        <option value="HAYIR">Çalışmıyor</option>
                      </SelectField>
                    </div>
                  </div>
                )}

                {advancedFilterTab === 'custom' && (
                  <div className="space-y-2.5">
                    {customFilterCriteria.length === 0 ? (
                      <p className="text-xs text-slate-500">Alan, koşul ve değer seçerek özel bir filtre ekleyin.</p>
                    ) : customFilterCriteria.map((criterion) => {
                      const field = customFilterFields.find((item) => item.key === criterion.field) || customFilterFields[0];
                      const operators =
                        field?.type === 'number' ? customNumberOperators :
                        field?.type === 'date' ? customDateOperators :
                        field?.type === 'choice' || field?.type === 'boolean' ? customChoiceOperators :
                        customTextOperators;
                      const needsValue = !['is_empty', 'is_not_empty'].includes(criterion.operator);

                      return (
                        <div key={criterion.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 md:grid-cols-[minmax(150px,1fr)_minmax(150px,0.8fr)_minmax(160px,1fr)_auto]">
                          <SelectField
                            aria-label="Özel filtre alanı"
                            value={criterion.field}
                            onChange={(e) => {
                              const nextField = customFilterFields.find((item) => item.key === e.target.value);
                              const nextOperator =
                                nextField?.type === 'number' ? 'equals' :
                                nextField?.type === 'date' ? 'equals' :
                                nextField?.type === 'choice' || nextField?.type === 'boolean' ? 'equals' :
                                'contains';
                              updateCustomFilter(criterion.id, { field: e.target.value, operator: nextOperator, value: '', secondValue: '' });
                            }}
                          >
                            {customFilterFields.map((item) => (
                              <option key={item.key} value={item.key}>{item.label}</option>
                            ))}
                          </SelectField>
                          <SelectField
                            aria-label="Özel filtre koşulu"
                            value={criterion.operator}
                            onChange={(e) => updateCustomFilter(criterion.id, { operator: e.target.value, secondValue: '' })}
                          >
                            {operators.map((operator) => (
                              <option key={operator.value} value={operator.value}>{operator.label}</option>
                            ))}
                          </SelectField>
                          {needsValue && (
                            field?.type === 'choice' ? (
                              <SelectField
                                aria-label={`${field.label} değeri`}
                                value={criterion.value}
                                onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                              >
                                <option value="">Seçin</option>
                                {field.options.map((option) => (
                                  <option key={option} value={option}>{option}</option>
                                ))}
                              </SelectField>
                            ) : field?.type === 'boolean' ? (
                              <SelectField
                                aria-label={`${field.label} değeri`}
                                value={criterion.value}
                                onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                              >
                                <option value="">Seçin</option>
                                <option value="EVET">Evet</option>
                                <option value="HAYIR">Hayır</option>
                              </SelectField>
                            ) : (
                              <div className="grid grid-cols-1 gap-2" style={criterion.operator === 'between' ? { gridTemplateColumns: '1fr 1fr' } : undefined}>
                                <input
                                  type={field?.type === 'number' ? 'number' : field?.type === 'date' ? 'date' : 'text'}
                                  value={criterion.value}
                                  onChange={(e) => updateCustomFilter(criterion.id, { value: e.target.value })}
                                  placeholder={field?.type === 'number' ? 'Değer' : field?.type === 'date' ? 'Tarih' : 'Örn. bil'}
                                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                                />
                                {criterion.operator === 'between' && (
                                  <input
                                    type="number"
                                    value={criterion.secondValue}
                                    onChange={(e) => updateCustomFilter(criterion.id, { secondValue: e.target.value })}
                                    placeholder="Bitiş"
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#003366]"
                                  />
                                )}
                              </div>
                            )
                          )}
                          <button
                            type="button"
                            aria-label="Bu özel filtreyi kaldır"
                            onClick={() => removeCustomFilter(criterion.id)}
                            className="justify-self-end rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-500 hover:border-red-200 hover:text-red-700"
                          >
                            Sil
                          </button>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={addCustomFilter}
                        disabled={customFilterFields.length === 0}
                        className="rounded-lg border border-[#003366] px-3 py-1.5 text-xs font-semibold text-[#003366] hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        + Filtre ekle
                      </button>
                      {customFilterCriteria.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCustomFilterCriteria([])}
                          className="text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-red-700"
                        >
                          Tümünü temizle
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div aria-live="polite">
              <p className="text-sm font-semibold text-slate-700">
                {selectedStudents.length > 0
                  ? `${selectedStudents.length} öğrenci seçildi · ${selectedRecipientEmails.length} e-posta adresi`
                  : 'E-posta göndermek için öğrenci seçin.'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Alıcı adresleri öğrenci numarasından oluşturulur.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportFilteredStudents}
                disabled={(selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length) === 0 || studentsExporting}
                className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {studentsExporting
                  ? 'Excel hazırlanıyor...'
                  : `Excel'e aktar (${selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length})`}
              </button>
              <button
                type="button"
                onClick={handleStudentFormPrint}
                disabled={(selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length) === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#003366] px-3 py-2 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icons.Printer className="h-3.5 w-3.5" />
                <span>Yazdır ({selectedStudents.length > 0 ? selectedStudents.length : filteredStudents.length})</span>
              </button>
              <button
                type="button"
                onClick={toggleVisibleStudents}
                disabled={filteredStudents.length === 0}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {allVisibleStudentsSelected ? 'Tümünün seçimini kaldır' : 'Tümünü seç'}
              </button>
              {selectedStudents.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedStudentNos([])}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    Seçimi temizle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotesInitialSelected(selectedStudentNos);
                      setAdvisorView('notes');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#003366] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#002244]"
                  >
                    <Icons.FileText className="h-4 w-4 text-[#F2C94C]" />
                    <span>Seçilenlere Not Ekle ({selectedStudents.length})</span>
                  </button>
                </>
              )}
              {selectedRecipientEmails.length > 0 && (
                <button
                  type="button"
                  onClick={() => setZimbraSendOpen((open) => !open)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F2C94C] px-4 py-2 text-xs font-bold text-[#003366] transition-colors hover:bg-[#E9B93F]"
                  aria-expanded={zimbraSendOpen}
                >
                  <Icons.Mail className="h-4 w-4" />
                  E-posta Gönder
                </button>
              )}
            </div>
          </div>
        </div>

        {zimbraSendOpen && selectedRecipientEmails.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#003366]">E-posta Gönder</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Bir şablon seçebilir veya doğrudan konu ve mesaj girebilirsiniz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZimbraSendOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#003366]"
              >
                Kapat
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(220px,0.35fr)_1fr]">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600" htmlFor="zimbra-template-select">
                  Mesaj şablonu
                </label>
                <SelectField
                  id="zimbra-template-select"
                  value={selectedZimbraTemplateId}
                  onChange={(event) => setSelectedZimbraTemplateId(event.target.value)}
                >
                  <option value="">Şablon kullanma (özel metin)</option>
                  {zimbraTemplates.map((template) => (
                    <option key={template.id} value={template.id}>{template.name}</option>
                  ))}
                </SelectField>
                <div className="text-xs text-slate-500">
                  Alıcı: {selectedRecipientEmails.length} öğrenci
                </div>
              </div>
              {selectedZimbraTemplateId ? (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
                  {(() => {
                    const template = zimbraTemplates.find((item) => item.id === selectedZimbraTemplateId);
                    return (
                      <>
                        <div className="mb-2"><strong>Konu:</strong> {template?.subject || '—'}</div>
                        <div className="whitespace-pre-wrap"><strong>Mesaj:</strong><br />{template?.body || '—'}</div>
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  <input
                    value={zimbraCustomTemplate.subject}
                    onChange={(event) => setZimbraCustomTemplate((current) => ({ ...current, subject: event.target.value }))}
                    placeholder="E-posta konusu"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#003366]"
                  />
                  <textarea
                    rows="5"
                    value={zimbraCustomTemplate.body}
                    onChange={(event) => setZimbraCustomTemplate((current) => ({ ...current, body: event.target.value }))}
                    placeholder="E-posta mesajını yazın..."
                    className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 outline-none focus:border-[#003366]"
                  />
                </div>
              )}
            </div>
            <div className="mt-3 flex justify-end">
              {(() => {
                const sendTemplate = selectedZimbraTemplateId
                  ? zimbraTemplates.find((item) => item.id === selectedZimbraTemplateId)
                  : zimbraCustomTemplate;
                const composeUrl = createZimbraComposeUrl(
                  selectedStudents.map((student) => student.ogrenci_no),
                  sendTemplate,
                  selectedStudents
                );
                return (
                  <a
                    href={composeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#003366] px-4 py-2 text-xs font-bold text-white hover:bg-[#002244]"
                  >
                    <Icons.Mail className="h-4 w-4 text-[#F2C94C]" />
                    E-posta Oluştur ve Gönder
                  </a>
                );
              })()}
            </div>
          </div>
        )}

        {filteredStudents.length > 0 ? (
          <>
            <div className="hidden shrink-0 overflow-x-auto lg:block">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Alıcı</th>
                    <th className="px-5 py-3.5">Öğrenci</th>
                    <th className="px-5 py-3.5">Akademik bilgi</th>
                    <th className="px-5 py-3.5">Durum</th>
                    <th className="px-5 py-3.5 text-right">Form</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedStudents.map((std) => {
                    const hasSpecial =
                      (std.engel_durumu && std.engel_durumu !== 'YOK') ||
                      (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK');
                    const isStudentSelected = selectedStudentNos.includes(std.ogrenci_no);
                    return (
                      <tr
                        key={std.ogrenci_no}
                        onClick={() => toggleStudentSelection(std.ogrenci_no)}
                        className={`cursor-pointer select-none transition-colors ${isStudentSelected ? 'bg-[#FFF7D6]/60' : 'hover:bg-[#FFFCF1]'}`}
                      >
                        <td className="px-5 py-3.5">
                          <input
                            type="checkbox"
                            checked={isStudentSelected}
                            aria-label={`${std.ad_soyad} için e-posta alıcısı seç`}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleStudentSelection(std.ogrenci_no)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#B08A00] focus:ring-[#F2C94C]"
                          />
                        </td>
                        <td className="px-5 py-3.5">
                          <div>
                            <div className="font-semibold text-slate-800">{std.ad_soyad}</div>
                            <div className="mt-0.5 text-xs text-slate-500">Öğrenci No: {std.ogrenci_no}</div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-700">{std.sinif}. Sınıf</div>
                          <div className="mt-0.5 text-xs text-slate-500">GANO: {std.gano ?? '—'}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          {std.ogrenim_durumu ? (
                            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {std.ogrenim_durumu}
                            </span>
                          ) : hasSpecial ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7D6] px-2.5 py-1 text-xs font-semibold text-[#6B5300]">
                              <Icons.AlertCircle className="h-3.5 w-3.5" />
                              Özel durum
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Bildirim yok</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenStudentDetail(std.ogrenci_no);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFF7D6]"
                          >
                            <Icons.FileText className="h-3.5 w-3.5" />
                            Formu aç
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="shrink-0 divide-y divide-slate-100 lg:hidden">
              {paginatedStudents.map((std) => {
                const hasSpecial =
                  (std.engel_durumu && std.engel_durumu !== 'YOK') ||
                  (std.kronik_hastalik_durumu && std.kronik_hastalik_durumu !== 'YOK');
                const isStudentSelected = selectedStudentNos.includes(std.ogrenci_no);
                return (
                  <div
                    key={std.ogrenci_no}
                    onClick={() => toggleStudentSelection(std.ogrenci_no)}
                    className={`flex cursor-pointer select-none gap-3 p-4 transition-colors ${isStudentSelected ? 'bg-[#FFF7D6]/60' : 'hover:bg-[#FFFCF1]'}`}
                  >
                    <input
                      type="checkbox"
                      checked={isStudentSelected}
                      aria-label={`${std.ad_soyad} için e-posta alıcısı seç`}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleStudentSelection(std.ogrenci_no)}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-[#B08A00] focus:ring-[#F2C94C]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-800">{std.ad_soyad}</div>
                          <div className="mt-0.5 text-xs text-slate-500">Öğrenci No: {std.ogrenci_no}</div>
                        </div>
                        {hasSpecial && (
                          <span className="shrink-0 rounded-full bg-[#FFF7D6] px-2 py-1 text-[11px] font-semibold text-[#6B5300]">
                            Özel durum
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{std.sinif}. Sınıf</span>
                        <span>GANO: {std.gano ?? '—'}</span>
                        {std.ogrenim_durumu && <span>{std.ogrenim_durumu}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleOpenStudentDetail(std.ogrenci_no);
                        }}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#003366]"
                      >
                        <Icons.FileText className="h-3.5 w-3.5" />
                        Formu görüntüle
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex min-h-[220px] flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF7D6] text-[#6B5300]">
              <Icons.Search className="h-5 w-5" />
            </span>
            <p className="font-semibold text-slate-700">Öğrenci bulunamadı</p>
            <p className="text-sm text-slate-500">Arama veya filtre ölçütlerini değiştirebilirsiniz.</p>
            <button
              type="button"
              onClick={() => {
                clearStudentFilters();
              }}
              className="mt-1 text-sm font-semibold text-[#6B5300] underline decoration-[#F2C94C] underline-offset-4"
            >
              Filtreleri temizle
            </button>
          </div>
        )}

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 sm:px-5">
          <span>
            {filteredStudents.length === 0
              ? `0 / ${advisorData?.ogrenciler?.length || 0} öğrenci gösteriliyor`
              : `${firstStudentIndex}–${lastStudentIndex} / ${filteredStudents.length} öğrenci gösteriliyor`}
          </span>
          {studentPageCount > 1 && (
            <nav aria-label="Öğrenci listesi sayfaları" className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Önceki öğrenci sayfası"
                onClick={() => changeStudentPage(Math.max(1, currentStudentPage - 1))}
                disabled={currentStudentPage === 1}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Önceki
              </button>
              <span className="whitespace-nowrap font-medium text-slate-600">
                Sayfa {currentStudentPage} / {studentPageCount}
              </span>
              <button
                type="button"
                aria-label="Sonraki öğrenci sayfası"
                onClick={() => changeStudentPage(Math.min(studentPageCount, currentStudentPage + 1))}
                disabled={currentStudentPage === studentPageCount}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sonraki
              </button>
            </nav>
          )}
        </div>
      </section>
      </>
      )}

            </div>
          </div>
        </div>
        </>
      )}

      {/* 4. Öğrenci Bilgi Formu (Tek Ekrana Sığan TF-ÖİŞL-13 Düzeni) */}
      {selectedStudent && (
        <section
          aria-labelledby="advisor-student-form-title"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          {/* Tek Satır Kompakt Üst Çubuk */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-4 border-[#F2C94C] border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:border-[#F2C94C] hover:bg-[#FFFDF5]"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span>Listeye Dön</span>
              </button>
              <div className="min-w-0">
                <h2 id="advisor-student-form-title" className="truncate text-sm font-bold leading-tight text-[#003366] sm:text-base">
                  {selectedStudent.ad_soyad}
                </h2>
                <div className="truncate text-xs font-medium text-slate-700">
                  No: {selectedStudent.ogrenci_no} · {selectedStudent.sinif}. Sınıf · GANO: {selectedStudent.gano ?? '—'} · {selectedStudent.ogrenim_durumu || '—'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveDrawerTab('all')}
                  className={`rounded-md px-3 py-1.5 transition-colors ${activeDrawerTab === 'all'
                    ? 'bg-white text-[#003366] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Bilgi Formu
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawerTab('notes')}
                  className={`rounded-md px-3 py-1.5 transition-colors ${activeDrawerTab === 'notes'
                    ? 'bg-white text-[#003366] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Danışman Notları ({studentNotes.length})
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportSingleStudent}
                disabled={drawerLoading || studentsExporting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icons.FileText className="h-3.5 w-3.5" />
                <span>{studentsExporting ? 'Hazırlanıyor...' : "Excel'e Aktar"}</span>
              </button>

              <button
                type="button"
                onClick={() => handleStudentFormPrint(selectedStudent)}
                disabled={drawerLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icons.Printer className="h-3.5 w-3.5" />
                <span>Yazdır</span>
              </button>
            </div>
          </div>

          {/* Form İçeriği */}
          <div className={activeDrawerTab === 'notes' ? 'bg-[#F8F9FA] p-3 sm:p-4' : 'bg-white px-4 py-3.5 text-sm leading-relaxed text-slate-900 sm:px-6 sm:py-4'}>
            {drawerLoading ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-8 h-8 border-4 border-slate-200 border-t-[#003366] rounded-full animate-spin mx-auto"></div>
                <div className="text-slate-500 font-medium">Öğrenci Bilgi Formu yükleniyor...</div>
              </div>
            ) : (
              <>
                {activeDrawerTab === 'all' && (
                  <div className="divide-y divide-slate-200">
                    {/* 1. Sol Fotoğraf + Sağ Kimlik, Akademik, İletişim & Adres */}
                    <div className="flex flex-col gap-4 pb-3.5 lg:flex-row lg:items-start">
                      <div className="flex h-40 w-32 shrink-0 items-center justify-center self-start overflow-hidden rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-500">
                        {selectedStudent.foto ? (
                          <img
                            src={selectedStudent.foto}
                            alt={selectedStudent.ad_soyad || 'Öğrenci Fotoğrafı'}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>FOTO</span>
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="truncate"><span className="font-medium text-slate-700">Adı Soyadı: </span><span className="font-semibold text-slate-950">{selectedStudent.ad_soyad || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">T.C. Kimlik No: </span><span className="font-semibold text-slate-950">{selectedStudent.tc_kimlik_no || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Öğrenci No: </span><span className="font-bold text-[#003366]">{selectedStudent.ogrenci_no || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Kan Grubu: </span><span className="font-bold text-rose-700">{selectedStudent.kan_grubu || '—'}</span></div>

                          <div className="truncate" title={selectedStudent.bolum || ''}><span className="font-medium text-slate-700">Bölümü: </span><span className="font-semibold text-slate-950">{selectedStudent.bolum || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Öğretim Türü: </span><span className="font-semibold text-slate-950">{selectedStudent.ogretim_turu || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Cep Tel: </span><span className="font-semibold text-slate-950">{selectedStudent.cep_tel || '—'}</span></div>
                          <div className="truncate" title={selectedStudent.eposta || ''}><span className="font-medium text-slate-700">E-Posta: </span><span className="font-semibold text-slate-950">{selectedStudent.eposta || '—'}</span></div>

                          <div className="truncate"><span className="font-medium text-slate-700">Doğum Yeri / Tarihi: </span><span className="font-semibold text-slate-950">{[selectedStudent.dogum_yeri, selectedStudent.dogum_tarihi].filter(Boolean).join(' / ') || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">Uyruğu: </span><span className="font-semibold text-slate-950">{selectedStudent.uyruk || '—'}</span></div>
                          <div className="truncate" title={selectedStudent.onceki_mezun_okul || ''}><span className="font-medium text-slate-700">Önceki Okul: </span><span className="font-semibold text-slate-950">{selectedStudent.onceki_mezun_okul || '—'}</span></div>
                          <div className="truncate"><span className="font-medium text-slate-700">GANO / Sınıf: </span><span className="font-bold text-[#003366]">{selectedStudent.gano ?? '—'} · {selectedStudent.sinif}. Sınıf ({selectedStudent.mezun_olabilir ? 'Mezun Olabilir' : selectedStudent.ogrenim_durumu || 'Aktif'})</span></div>
                        </div>

                        <div className="grid grid-cols-1 gap-x-6 gap-y-1 border-t border-slate-200/80 pt-2 lg:grid-cols-2">
                          <div>
                            <span className="font-medium text-slate-700">Konya Adresi ({selectedStudent.ikamet_turu || 'Belirtilmedi'}{selectedStudent.ikamet_turu === 'Diğer' && selectedStudent.ikamet_diger_aciklama ? `: ${selectedStudent.ikamet_diger_aciklama}` : ''}): </span>
                            <span className="font-semibold text-slate-950">{selectedStudent.adres || '—'}</span>
                          </div>
                          <div>
                            <span className="font-medium text-slate-700">Aile Ev Adresi & Tel: </span>
                            <span className="font-semibold text-slate-950">
                              {[selectedStudent.aile_adres, selectedStudent.aile_ili, selectedStudent.aile_telefon].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Özel & Sağlık Durumları */}
                    <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 py-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <span className="font-medium text-slate-700">Engel Durumu: </span>
                        <span className="font-semibold text-slate-950">
                          {selectedStudent.engel_durumu || 'YOK'}
                          {selectedStudent.engel_durumu === 'VAR' && selectedStudent.engel_orani ? ` (%${selectedStudent.engel_orani})` : ''}
                          {selectedStudent.engel_durumu === 'VAR' && selectedStudent.engel_belgesi_var_mi
                            ? ` · ${selectedStudent.engel_belgesi_var_mi === 'EVET' ? 'Belgeli' : 'Belgesiz'}`
                            : ''}
                          {selectedStudent.engel_durumu === 'VAR' && selectedStudent.engel_aciklama ? ` — ${selectedStudent.engel_aciklama}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-700">Kronik Hastalık: </span>
                        <span className="font-semibold text-slate-950">
                          {selectedStudent.kronik_hastalik_durumu || 'YOK'}
                          {selectedStudent.kronik_hastalik_durumu === 'VAR' && selectedStudent.kronik_hastalik_aciklama ? ` — ${selectedStudent.kronik_hastalik_aciklama}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-700">Şehit / Gazi Çocuğu: </span>
                        <span className="font-semibold text-slate-950">{selectedStudent.sehit_gazi_cocugu || 'HAYIR'}</span>
                      </div>
                      <div>
                        <span className="font-medium text-slate-700">Yetiştirme Yurdu: </span>
                        <span className="font-semibold text-slate-950">{selectedStudent.yetistirme_yurdu || 'HAYIR'}</span>
                      </div>
                    </div>

                    {/* 3. Anne ve Baba Bilgileri */}
                    <div className="grid grid-cols-1 gap-y-3 py-3 lg:grid-cols-2 lg:divide-x lg:divide-slate-200">
                      <div className="space-y-1.5 lg:pr-6">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#003366]">
                          <span>Anne</span>
                          <span className="font-normal text-slate-400">·</span>
                          <span className="font-semibold text-slate-800">
                            {selectedStudent.anne_hayatta || 'SAĞ'}{selectedStudent.anne_hayatta === 'VEFAT' && selectedStudent.anne_vefat_yili ? ` (${selectedStudent.anne_vefat_yili})` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-x-5 gap-y-1 sm:grid-cols-2">
                          <div><span className="font-medium text-slate-700">Adı Soyadı: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_ad_soyad || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Cep Tel: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_cep_tel || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Mesleği: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_meslek || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Sosyal Güvence: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_sosyal_guvence || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">İş Yeri: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_isyeri || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Aylık Gelir: </span><span className="font-semibold text-slate-950">{`${formatCurrencyDisplay(selectedStudent.anne_aylik_gelir)} TL`}</span></div>
                          <div className="sm:col-span-2"><span className="font-medium text-slate-700">Öğrenim Durumu: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_ogrenim_durumu || '—'}</span></div>
                        </div>
                      </div>

                      <div className="space-y-1.5 lg:pl-6">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#003366]">
                          <span>Baba</span>
                          <span className="font-normal text-slate-400">·</span>
                          <span className="font-semibold text-slate-800">
                            {selectedStudent.baba_hayatta || 'SAĞ'}{selectedStudent.baba_hayatta === 'VEFAT' && selectedStudent.baba_vefat_yili ? ` (${selectedStudent.baba_vefat_yili})` : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-x-5 gap-y-1 sm:grid-cols-2">
                          <div><span className="font-medium text-slate-700">Adı Soyadı: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_ad_soyad || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Cep Tel: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_cep_tel || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Mesleği: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_meslek || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Sosyal Güvence: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_sosyal_guvence || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">İş Yeri: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_isyeri || '—'}</span></div>
                          <div><span className="font-medium text-slate-700">Aylık Gelir: </span><span className="font-semibold text-slate-950">{`${formatCurrencyDisplay(selectedStudent.baba_aylik_gelir)} TL`}</span></div>
                          <div className="sm:col-span-2"><span className="font-medium text-slate-700">Öğrenim Durumu: </span><span className="font-semibold text-slate-950">{selectedStudent.baba_ogrenim_durumu || '—'}</span></div>
                        </div>
                      </div>
                    </div>

                    {/* 4. Aile Sosyo-Ekonomik, Kardeşler & Burs / Kredi / Çalışma */}
                    <div className="space-y-2 pt-3">
                      <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-5">
                        <div><span className="font-medium text-slate-700">Anne-Baba: </span><span className="font-semibold text-slate-950">{selectedStudent.anne_baba_birlikte_mi || 'BİRLİKTE'}</span></div>
                        <div>
                          <span className="font-medium text-slate-700">Ailede Engelli: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.ailede_engelli_birey || 'YOK'}
                            {selectedStudent.ailede_engelli_aciklama ? ` (${selectedStudent.ailede_engelli_aciklama})` : ''}
                          </span>
                        </div>
                        <div><span className="font-medium text-slate-700">Aile Aylık Geliri: </span><span className="font-semibold text-slate-950">{`${formatCurrencyDisplay(selectedStudent.aile_aylik_gelir)} TL`}</span></div>
                        <div><span className="font-medium text-slate-700">Oturduğu Ev: </span><span className="font-semibold text-slate-950">{selectedStudent.aile_oturdugu_ev || 'KENDİ EVİ'}</span></div>
                        <div><span className="font-medium text-slate-700">Mülkler: </span><span className="font-semibold text-slate-950">{selectedStudent.aile_mulkleri || 'Yok'}</span></div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-200/80 pt-2">
                        <span className="font-medium text-slate-700">Kardeş Sayısı:</span>
                        <span>İlk/Orta <strong className="text-slate-950">{selectedStudent.kardes_okul_oncesi_ilkogretim || 0}</strong></span>
                        <span>Lise <strong className="text-slate-950">{selectedStudent.kardes_lise || 0}</strong></span>
                        <span>Üni (Kent İçi) <strong className="text-slate-950">{selectedStudent.kardes_uni_kent_ici || 0}</strong></span>
                        <span>Üni (Kent Dışı) <strong className="text-slate-950">{selectedStudent.kardes_uni_kent_disi || 0}</strong></span>
                        <span className="font-bold text-[#003366]">Toplam: {calculateTotalSiblings(selectedStudent)}</span>
                      </div>

                      <div className="grid grid-cols-1 gap-x-6 gap-y-1 border-t border-slate-200/80 pt-2 sm:grid-cols-3">
                        <div>
                          <span className="font-medium text-slate-700">Burs Alıyor mu: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.burs_aliyor_mu || 'HAYIR'}
                            {selectedStudent.burs_aliyor_mu === 'EVET' && Array.isArray(selectedStudent.burslar) && selectedStudent.burslar.length > 0
                              ? ` (${selectedStudent.burslar.map((b) => `${b.kurum}: ${formatCurrencyDisplay(b.miktar)} TL`).join(', ')})`
                              : selectedStudent.burs_aliyor_mu === 'EVET'
                                ? ` (${formatCurrencyDisplay(selectedStudent.burs_miktari)} TL/Ay)`
                                : ''}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Öğrenim Kredisi: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.ogrenim_kredisi_aliyor_mu || 'HAYIR'}
                            {selectedStudent.ogrenim_kredisi_aliyor_mu === 'EVET' ? ` (${formatCurrencyDisplay(selectedStudent.ogrenim_kredisi_miktari)} TL/Ay)` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700">Çalışıyor mu: </span>
                          <span className="font-semibold text-slate-950">
                            {selectedStudent.calisiyor_musunuz || 'HAYIR'}
                            {selectedStudent.calisiyor_musunuz === 'EVET' ? ` (${formatCurrencyDisplay(selectedStudent.calisma_gelir_miktari)} TL/Ay)` : ''}
                          </span>
                        </div>
                      </div>

                      {(() => {
                        const score = calculateScholarshipScore(selectedStudent, scholarshipCriteria);
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 text-xs">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-700">
                              <span className="font-bold text-[#003366]">Burs Puanı Dökümü:</span>
                              <span>Ekonomik: <strong>{score.detay.ekonomik}</strong></span>
                              <span>Aile: <strong>{score.detay.aile}</strong></span>
                              <span>Barınma: <strong>{score.detay.barinma}</strong></span>
                              <span>Kardeş: <strong>{score.detay.kardes}</strong></span>
                              <span>Burs/İş: <strong>{score.detay.gelir_burs}</strong></span>
                              <span>GANO: <strong>{score.detay.akademik}</strong></span>
                              {score.oncelikli_ek_puan > 0 && (
                                <span className="font-semibold text-amber-700">
                                  Öncelikli: +{score.oncelikli_ek_puan} ({score.oncelikli_nedenler.join(', ')})
                                </span>
                              )}
                            </div>
                            <span className="rounded-full bg-[#FFF7D6] px-3 py-0.5 font-bold text-[#003366]">
                              Toplam: {score.toplam} Puan
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {activeDrawerTab === 'notes' && (
                    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                      <div className="mb-4 border-b border-[#F2C94C]/70 pb-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="text-base font-bold text-[#003366]">
                              Danışman Notları — {selectedStudent.ad_soyad}
                            </h4>
                            <p className="mt-1 text-xs text-slate-500">
                              Bu notları öğrenci göremez. Danışman değişse bile notu oluşturan danışman bilgisi korunur.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const currentNo = selectedStudent.ogrenci_no;
                              setSelectedStudent(null);
                              setNotesInitialSelected([currentNo]);
                              setAdvisorView('notes');
                            }}
                            className="rounded-lg border border-[#003366] bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] transition-colors hover:bg-blue-50"
                          >
                            Toplu Not Paneline Git
                          </button>
                        </div>
                      </div>

                      <form onSubmit={handleSaveStudentNote} className="space-y-3">
                        <label className="block text-sm font-semibold text-slate-700">
                          Not türü
                          <SelectField
                            value={noteType}
                            onChange={(event) => setNoteType(event.target.value)}
                            disabled={notesSaving}
                            className="mt-1"
                          >
                            <option value="GENEL">Genel</option>
                            <option value="AKADEMIK">Akademik</option>
                            <option value="BURSLAR">Burs</option>
                            <option value="GORUSME">Görüşme</option>
                          </SelectField>
                        </label>
                        <label className="block text-sm font-semibold text-slate-700">
                          Not
                          <textarea
                            required
                            maxLength={5000}
                            rows={4}
                            value={noteContent}
                            onChange={(event) => setNoteContent(event.target.value)}
                            disabled={notesSaving}
                            placeholder="Öğrenciyle ilgili danışman notunu yazın."
                            className="mt-1 block w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal outline-none focus:border-[#F2C94C] focus:ring-2 focus:ring-[#F2C94C]/30 disabled:bg-slate-50"
                          />
                        </label>
                        {notesError && <p role="alert" className="text-sm text-red-700">{notesError}</p>}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={notesSaving || !noteContent.trim()}
                            className="rounded-lg bg-[#003366] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#002244] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {notesSaving ? 'Kaydediliyor...' : editingNoteId ? 'Notu güncelle' : 'Not ekle'}
                          </button>
                          {editingNoteId && (
                            <button
                              type="button"
                              disabled={notesSaving}
                              onClick={() => {
                                setEditingNoteId(null);
                                setNoteContent('');
                                setNoteType('GENEL');
                              }}
                              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                            >
                              Düzenlemekten vazgeç
                            </button>
                          )}
                        </div>
                      </form>

                      <div className="mt-5 space-y-3">
                        {notesLoading ? (
                          <p className="py-6 text-center text-sm text-slate-500">Notlar yükleniyor...</p>
                        ) : studentNotes.length === 0 ? (
                          <p className="py-6 text-center text-sm text-slate-500">Bu öğrenci için henüz not yok.</p>
                        ) : studentNotes.map((note) => (
                          <article key={note.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <span className="rounded-full bg-[#FFF7D6] px-2.5 py-1 text-xs font-semibold text-[#6B5300]">
                                {{ GENEL: 'Genel', AKADEMIK: 'Akademik', BURSLAR: 'Burs', GORUSME: 'Görüşme' }[note.not_turu] || note.not_turu}
                              </span>
                              <time className="text-xs text-slate-500" dateTime={note.olusturulma_tarihi}>
                                {new Date(note.olusturulma_tarihi).toLocaleString('tr-TR', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                  hour12: false
                                })}
                              </time>
                            </div>
                            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-800">{note.icerik}</p>
                            <p className="mt-3 text-xs text-slate-500">
                              Yazan: {note.yazan_danisman_ad_soyad} · E-posta: {note.yazan_danisman_sicil_no}
                            </p>
                            {note.guncelleyen_danisman_sicil_no && (
                              <p className="mt-1 text-xs text-slate-500">
                                Son güncelleyen: {note.guncelleyen_danisman_ad_soyad} · E-posta: {note.guncelleyen_danisman_sicil_no}
                              </p>
                            )}
                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                disabled={notesSaving}
                                onClick={() => {
                                  setEditingNoteId(note.id);
                                  setNoteType(note.not_turu);
                                  setNoteContent(note.icerik);
                                }}
                                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#003366] hover:border-[#F2C94C]"
                              >
                                Düzenle
                              </button>
                              <button
                                type="button"
                                disabled={notesSaving}
                                onClick={() => handleDeleteStudentNote(note.id)}
                                className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                Sil
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>
        </section>
      )}
    </div>
  );
}

