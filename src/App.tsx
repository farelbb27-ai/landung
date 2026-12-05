import { useEffect, useState } from 'react';
import { api, setAuthToken } from './services/api';
import type { LetterheadConfig, TeacherProfile, UserRole } from './shared/instrument';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { GuruWorkspace } from './components/GuruWorkspace';
import { AdminWorkspace } from './components/AdminWorkspace';

const DEFAULT_LETTERHEAD: LetterheadConfig = {
  pemerintahDaerah: 'PEMERINTAH KABUPATEN CILACAP',
  dinas: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  namaSekolah: 'SMP NEGERI 1 CILACAP',
  alamat: 'Jl. Jend. Ahmad Yani No. 15, Cilacap, Jawa Tengah 53212',
  telepon: '(0282) 533015',
  emailWebsite: 'smpn1cilacap.sch.id · info@smpn1cilacap.sch.id',
  kotaTanggal: 'Cilacap',
  namaKepalaSekolah: 'Kepala SMP Negeri 1 Cilacap',
  nipKepalaSekolah: 'NIP. -',
  namaPengawas: 'Pengawas Pembina SMP Negeri 1 Cilacap',
  nipPengawas: 'NIP. -',
  logoDataUrl: null,
};

export default function App() {
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [letterhead, setLetterhead] = useState<LetterheadConfig>(DEFAULT_LETTERHEAD);
  const [authModalRole, setAuthModalRole] = useState<UserRole | null>(null);
  const [session, setSession] = useState<{
    role: UserRole;
    name: string;
    teacher?: TeacherProfile;
  } | null>(null);

  const loadBootstrap = async () => {
    try {
      const data = await api.getBootstrap();
      setAdminConfigured(data.adminConfigured);
      setLetterhead(data.letterhead);
    } catch {
      // keep defaults if server still starting
    }
  };

  useEffect(() => {
    void loadBootstrap();
  }, []);

  const handleLogout = () => {
    setAuthToken(null);
    setSession(null);
    void loadBootstrap();
  };

  if (session?.role === 'guru' && session.teacher) {
    return (
      <GuruWorkspace
        teacher={session.teacher}
        letterhead={letterhead}
        onTeacherUpdate={(t) => setSession({ role: 'guru', name: t.nama, teacher: t })}
        onLogout={handleLogout}
      />
    );
  }

  if (session?.role === 'admin') {
    return (
      <AdminWorkspace
        adminName={session.name}
        letterhead={letterhead}
        onLetterheadChange={setLetterhead}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <>
      <LandingPage letterhead={letterhead} onOpenAuth={(role) => setAuthModalRole(role)} />
      {authModalRole && (
        <AuthModal
          role={authModalRole}
          adminConfigured={adminConfigured}
          onClose={() => setAuthModalRole(null)}
          onAdminConfiguredChange={() => setAdminConfigured(true)}
          onSuccess={(user) => {
            setSession(user);
            setAuthModalRole(null);
          }}
        />
      )}
    </>
  );
}
