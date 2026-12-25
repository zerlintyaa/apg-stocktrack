import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import './App.css'

const menuItems = [
  { name: 'Dashboard', label: 'Dashboard', icon: '▦' },
  { name: 'Data Barang', label: 'Data Barang', icon: '⬡' },
  { name: 'Riwayat Event', label: 'Daftar Event', icon: '▣' },
  { name: 'Riwayat Transaksi', label: 'Riwayat Transaksi', icon: '↓' },
  { name: 'Laporan', label: 'Laporan', icon: '▥' },
  { name: 'Riwayat Aktivitas', label: 'Riwayat Aktivitas', icon: '◈' },
  { name: 'Persetujuan Akun', label: 'Persetujuan Akun', icon: '✓', adminOnly: true },
]

const formatNumber = (value) =>
  Number(value || 0).toLocaleString('id-ID')

const formatDate = (value) => {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function getStoredReadNotificationKeys(userId) {
  if (!userId || typeof window === 'undefined') return new Set()

  try {
    const stored = window.localStorage.getItem(
      `apg-stocktrack-read-notifications:${userId}`
    )
    const parsed = stored ? JSON.parse(stored) : []
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

const rentalEventStatuses = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  ongoing: 'Ongoing',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

function App() {
  const [activePage, setActivePage] = useState('Riwayat Event')
  const [session, setSession] = useState(null)
  const notificationSessionUserId = useRef(null)
  const [profile, setProfile] = useState(null)
  const [authInitializing, setAuthInitializing] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileNewPassword, setProfileNewPassword] = useState('')
  const [profileConfirmPassword, setProfileConfirmPassword] = useState('')
  const [profilePasswordLoading, setProfilePasswordLoading] = useState(false)
  const [profilePasswordMessage, setProfilePasswordMessage] = useState('')
  const [profilePasswordError, setProfilePasswordError] = useState('')
  const [profileNameDraft, setProfileNameDraft] = useState('')
  const [profileNameSaving, setProfileNameSaving] = useState(false)
  const [profileNameMessage, setProfileNameMessage] = useState('')
  const [profileNameError, setProfileNameError] = useState('')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const [authSaving, setAuthSaving] = useState(false)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() => {
    if (typeof window === 'undefined') return false
    return /(?:^|&)type=recovery(?:&|$)/.test(window.location.hash.replace(/^#/, ''))
  })
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordResetLoading, setPasswordResetLoading] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [authMode, setAuthMode] = useState('login')
  const [registerName, setRegisterName] = useState('')
  const [registerEmail, setRegisterEmail] = useState('')
  const [registerPassword, setRegisterPassword] = useState('')
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpEmail, setOtpEmail] = useState('')
  const [pendingRegistrations, setPendingRegistrations] = useState([])
  const [pendingRegistrationsLoading, setPendingRegistrationsLoading] = useState(false)
  const [approvalRoles, setApprovalRoles] = useState({})
  const [approvalActionUserId, setApprovalActionUserId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [products, setProducts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [activityLogs, setActivityLogs] = useState([])
  const [activityLogsLoading, setActivityLogsLoading] = useState(false)
  const [activityLogsError, setActivityLogsError] = useState('')
  const [activitySearch, setActivitySearch] = useState('')
  const [activityTypeFilter, setActivityTypeFilter] = useState('all')
  const [activityStartDate, setActivityStartDate] = useState('')
  const [activityEndDate, setActivityEndDate] = useState('')
  const [activityPage, setActivityPage] = useState(1)
  const [showNotifications, setShowNotifications] = useState(false)
  const [readNotificationKeys, setReadNotificationKeys] = useState(() => new Set())
  const [rentalEvents, setRentalEvents] = useState([])
  const [rentalEventsLoading, setRentalEventsLoading] = useState(false)
  const [rentalEventsError, setRentalEventsError] = useState('')
  const [rentalEventSearch, setRentalEventSearch] = useState('')
  const [rentalEventMonth, setRentalEventMonth] = useState('')
  const [rentalDialog, setRentalDialog] = useState(null)
  const [rentalAction, setRentalAction] = useState('')
  const [rentalOutgoingQuantities, setRentalOutgoingQuantities] = useState({})
  const [rentalReturnQuantities, setRentalReturnQuantities] = useState({})
  const [rentalEventForm, setRentalEventForm] = useState({
    event_name: '',
    client_name: '',
    event_location: '',
    start_date: '',
    end_date: '',
    planned_return_date: '',
    notes: '',
    items: [{ product_id: '', quantity_reserved: '' }],
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [productStatusFilter, setProductStatusFilter] = useState('all')
  const [productPage, setProductPage] = useState(1)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [selectedHistoryTransaction, setSelectedHistoryTransaction] = useState(null)
  const [modalType, setModalType] = useState('')
  const [formProduct, setFormProduct] = useState({
    item_code: '',
    name: '',
    unit: '',
    minimum_stock: '',
  })

  const [transactionType, setTransactionType] = useState('incoming')
  const [transactionDate, setTransactionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  )
  const [reportPrintDate, setReportPrintDate] = useState(() =>
    formatDate(new Date())
  )
  const [transactionProduct, setTransactionProduct] = useState('')
  const [transactionProductMode, setTransactionProductMode] = useState('new')
  const [transactionQuantity, setTransactionQuantity] = useState('')
  const [transactionNotes, setTransactionNotes] = useState('')
  const [newTransactionProduct, setNewTransactionProduct] = useState({
    item_code: '',
    name: '',
    unit: '',
    minimum_stock: '',
  })
  const [showTransactionDialog, setShowTransactionDialog] = useState(false)

  async function fetchProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('id, item_code, name, unit, current_stock, minimum_stock, is_active')
      .order('item_code', { ascending: true })

    if (error) throw error
    setProducts(data || [])
  }

  async function fetchTransactions() {
    const { data, error } = await supabase
      .from('stock_transactions')
      .select(`
        id,
        user_id,
        transaction_code,
        transaction_date,
        transaction_type,
        status,
        notes,
        stock_transaction_items (
          id,
          quantity,
          products (
            item_code,
            name,
            unit
          )
        )
      `)
      .order('transaction_date', { ascending: false })

    if (error) throw error

    const transactionRows = data || []
    const userIds = [...new Set(transactionRows.map((item) => item.user_id).filter(Boolean))]
    let profilesByUserId = {}

    if (userIds.length > 0) {
      const { data: profileRows, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, role')
        .in('user_id', userIds)

      if (profilesError) throw profilesError

      profilesByUserId = Object.fromEntries(
        (profileRows || []).map((item) => [item.user_id, item])
      )
    }

    setTransactions(
      transactionRows.map((item) => ({
        ...item,
        creator_profile: profilesByUserId[item.user_id] || null,
      }))
    )
  }

  async function fetchActivityLogs() {
    setActivityLogsLoading(true)
    setActivityLogsError('')

    try {
      const { data, error } = await supabase
        .from('event_logs')
        .select('id, event_name, description, user_id, entity_type, entity_id, metadata, created_at')
        .order('created_at', { ascending: false })
        .limit(100)

      if (error) throw error

      const logs = data || []
      const userIds = [...new Set(logs.map((item) => item.user_id).filter(Boolean))]
      let profilesByUserId = {}

      if (userIds.length > 0) {
        const { data: profileRows, error: profilesError } = await supabase
          .from('profiles')
          .select('user_id, full_name, role')
          .in('user_id', userIds)

        if (profilesError) throw profilesError

        profilesByUserId = Object.fromEntries(
          (profileRows || []).map((item) => [item.user_id, item])
        )
      }

      // Riwayat aktivitas hanya menampilkan tindakan Admin dan Staff.
      setActivityLogs(
        logs
          .map((item) => ({
            ...item,
            actor: profilesByUserId[item.user_id] || null,
          }))
          .filter((item) => ['admin', 'staff'].includes(item.actor?.role))
      )
    } catch (err) {
      setActivityLogsError(`Gagal memuat riwayat aktivitas: ${err.message}`)
      setActivityLogs([])
    } finally {
      setActivityLogsLoading(false)
    }
  }

  async function fetchRentalEvents() {
    setRentalEventsLoading(true)
    setRentalEventsError('')
    try {
      const { data, error } = await supabase
        .from('rental_events')
        .select(`
          id,
          event_name,
          client_name,
          event_location,
          start_date,
          end_date,
          planned_return_date,
          status,
          notes,
          created_at,
          rental_event_items (
            id,
            event_id,
            product_id,
            quantity_reserved,
            quantity_out,
            products (
              id,
              item_code,
              name,
              unit
            ),
            rental_item_returns (
              id,
              rental_item_id,
              quantity_good,
              quantity_damaged,
              quantity_lost,
              notes,
              returned_at
            )
          )
        `)
        .order('start_date', { ascending: false })

      if (error) throw error
      setRentalEvents(data || [])
      return true
    } catch (err) {
      setRentalEventsError(`Gagal memuat daftar event: ${err.message}`)
      setRentalEvents([])
      return false
    } finally {
      setRentalEventsLoading(false)
    }
  }

  async function refreshData() {
    if (activePage === 'Riwayat Aktivitas') {
      await fetchActivityLogs()
      return
    }

    if (activePage === 'Riwayat Event') {
      const results = await Promise.all([
        fetchRentalEvents(),
        fetchProducts().catch((err) => {
          setError(`Gagal memuat data perlengkapan: ${err.message}`)
          return false
        }),
      ])
      if (results[0] && results[1] !== false) {
        setSuccess('Daftar event dan data perlengkapan berhasil diperbarui.')
      }
      return
    }

    setLoading(true)
    setError('')

    try {
      await Promise.all([fetchProducts(), fetchTransactions()])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const syncSession = useCallback((nextSession) => {
    const nextUserId = nextSession?.user?.id || null
    if (notificationSessionUserId.current !== nextUserId) {
      const previousUserId = notificationSessionUserId.current
      notificationSessionUserId.current = nextUserId
      setReadNotificationKeys(getStoredReadNotificationKeys(nextUserId))
      if (previousUserId && nextUserId && previousUserId !== nextUserId) {
        setActivePage('Dashboard')
      }
    }
    setSession(nextSession)
  }, [])

  // Memulihkan sesi dan menangani callback reset password dari Supabase.
  useEffect(() => {
    let mounted = true

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!mounted) return

        // Jangan biarkan sesi recovery langsung masuk ke dashboard.
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true)
          setAuthNotice('')
          setNewPassword('')
          setConfirmPassword('')
        }

        syncSession(nextSession)
        setAuthError('')
      }
    )

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return
      if (sessionError) setAuthError(sessionError.message)
      syncSession(data?.session || null)
      setAuthInitializing(false)
    }).catch((err) => {
      if (!mounted) return
      setAuthError(err.message)
      setAuthInitializing(false)
    })

    return () => {
      mounted = false
      authListener?.subscription?.unsubscribe()
    }
  }, [syncSession])

  // Profil menentukan hak akses; data aplikasi baru dimuat setelah profil valid.
  const sessionUserId = session?.user?.id || null
  useEffect(() => {
    let cancelled = false

    async function loadAuthenticatedProfile() {
      if (!sessionUserId) {
        setProfile(null)
        setProfileLoading(false)
        setProducts([])
        setTransactions([])
        setRentalEvents([])
        setRentalEventsError('')
        setLoading(false)
        setProfileLoading(false)
        return
      }

      setLoading(true)
      setProfileLoading(true)
      setAuthError('')

      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, full_name, role, must_change_password, avatar_url')
        .eq('user_id', sessionUserId)
        .maybeSingle()

      if (cancelled) return

      if (profileError) {
        setProfile(null)
        setAuthError(`Gagal membaca profil akun: ${profileError.message}`)
        setLoading(false)
        setProfileLoading(false)
        return
      }

      if (!data || !['admin', 'staff', 'viewer'].includes(data.role)) {
        setProfile(null)
        setAuthError(
          'Akun berhasil login, tetapi profil atau role belum terdaftar. Hubungi administrator APG StockTrack.'
        )
        setProducts([])
        setTransactions([])
        setLoading(false)
        setProfileLoading(false)
        return
      }

      setProfile(data)
      setProfileNameDraft(data.full_name || '')
      try {
        await Promise.all([fetchProducts(), fetchTransactions()])
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) {
          setLoading(false)
          setProfileLoading(false)
        }
      }
    }

    loadAuthenticatedProfile()
    return () => {
      cancelled = true
    }
  }, [sessionUserId])

  const user = session?.user || null

  const role = profile?.role || ''
  const isAdmin = role === 'admin'
  const canCreateTransactions = role === 'admin' || role === 'staff'

  const visibleMenuItems = menuItems.filter((item) => {
    return !item.adminOnly || isAdmin
  })

  async function handleLogin(event) {
    event.preventDefault()
    setAuthSaving(true)
    setAuthError('')
    setAuthNotice('')

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    })

    if (loginError) setAuthError(loginError.message)
    else setLoginPassword('')
    setAuthSaving(false)
  }

  async function handleRegister(event) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    const email = registerEmail.trim().toLowerCase()

    if (!registerName.trim()) {
      setAuthError('Nama lengkap wajib diisi.')
      return
    }
    if (registerPassword.length < 8) {
      setAuthError('Password minimal 8 karakter.')
      return
    }
    if (!/[a-z]/.test(registerPassword) || !/[A-Z]/.test(registerPassword) ||
        !/[0-9]/.test(registerPassword) || !/[^A-Za-z0-9]/.test(registerPassword)) {
      setAuthError('Password harus mengandung huruf kecil, huruf besar, angka, dan simbol.')
      return
    }
    if (registerPassword !== registerConfirmPassword) {
      setAuthError('Konfirmasi password tidak cocok.')
      return
    }

    setAuthSaving(true)
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password: registerPassword,
        options: { data: { full_name: registerName.trim() } },
      })
      if (signUpError) throw signUpError
      if (data?.user?.identities?.length === 0) {
        throw new Error('Email ini sudah terdaftar. Silakan login atau gunakan email lain.')
      }
      if (data?.session) await supabase.auth.signOut()
      setOtpEmail(email)
      setOtpCode('')
      setAuthMode('otp')
      setAuthNotice(`Kode verifikasi telah dikirim ke ${email}. Periksa inbox atau folder spam.`)
      setRegisterPassword('')
      setRegisterConfirmPassword('')
    } catch (err) {
      setAuthError(err.message || 'Pendaftaran gagal. Silakan coba lagi.')
    } finally {
      setAuthSaving(false)
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    if (!/^\d{8}$/.test(otpCode.trim())) {
      setAuthError('Masukkan kode OTP 8 digit dari email.')
      return
    }
    setAuthSaving(true)
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: otpEmail,
        token: otpCode.trim(),
        type: 'signup',
      })
      if (verifyError) throw verifyError
      await supabase.auth.signOut()
      setAuthMode('login')
      setLoginEmail(otpEmail)
      setAuthNotice('Email berhasil diverifikasi. Silakan masuk dengan akun kamu.')
      setOtpCode('')
    } catch (err) {
      setAuthError(err.message || 'Verifikasi OTP gagal. Periksa kembali kodenya.')
    } finally {
      setAuthSaving(false)
    }
  }

  async function handleResendOtp() {
    setAuthError('')
    setAuthNotice('')
    setAuthSaving(true)
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: otpEmail,
      })
      if (resendError) throw resendError
      setAuthNotice(`Kode OTP baru telah dikirim ke ${otpEmail}.`)
    } catch (err) {
      setAuthError(err.message || 'Gagal mengirim ulang kode OTP.')
    } finally {
      setAuthSaving(false)
    }
  }

  async function fetchPendingRegistrations() {
    if (!isAdmin) return
    setPendingRegistrationsLoading(true)
    setError('')
    try {
      const { data, error: pendingError } = await supabase.rpc(
        'get_pending_registrations'
      )
      if (pendingError) throw pendingError

      const registrations = data || []
      setPendingRegistrations(registrations)
      setApprovalRoles((previous) => {
        const next = { ...previous }
        registrations.forEach((registration) => {
          if (!next[registration.user_id]) {
            next[registration.user_id] = 'viewer'
          }
        })
        return next
      })
    } catch (err) {
      setError(`Gagal memuat pendaftaran: ${err.message}`)
    } finally {
      setPendingRegistrationsLoading(false)
    }
  }

  async function handleApproveRegistration(userId) {
    if (!isAdmin || approvalActionUserId) return
    setApprovalActionUserId(userId)
    setError('')
    setSuccess('')
    try {
      const { error: approveError } = await supabase.rpc(
        'approve_user_registration',
        {
          p_user_id: userId,
          p_role: approvalRoles[userId] || 'viewer',
        }
      )
      if (approveError) throw approveError
      setSuccess('Pendaftaran berhasil disetujui.')
      await fetchPendingRegistrations()
    } catch (err) {
      setError(`Gagal menyetujui pendaftaran: ${err.message}`)
    } finally {
      setApprovalActionUserId('')
    }
  }

  async function handleRejectRegistration(userId) {
    if (!isAdmin || approvalActionUserId) return
    if (!window.confirm('Tolak pendaftaran akun ini?')) return

    setApprovalActionUserId(userId)
    setError('')
    setSuccess('')
    try {
      const { error: rejectError } = await supabase.rpc(
        'reject_user_registration',
        { p_user_id: userId }
      )
      if (rejectError) throw rejectError
      setSuccess('Pendaftaran berhasil ditolak.')
      await fetchPendingRegistrations()
    } catch (err) {
      setError(`Gagal menolak pendaftaran: ${err.message}`)
    } finally {
      setApprovalActionUserId('')
    }
  }

  function renderAccountApprovalPage() {
    return (
      <section className="approval-page">
        <div className="approval-heading">
          <div>
            <span className="approval-eyebrow">MANAJEMEN AKUN</span>
            <h2>Persetujuan Akun</h2>
            <p>Tinjau pendaftaran dan tetapkan role sebelum menyetujui akun.</p>
          </div>
          <div className="approval-heading-actions">
            <span className="approval-count">
              {pendingRegistrations.length} menunggu
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={fetchPendingRegistrations}
              disabled={pendingRegistrationsLoading}
            >
              {pendingRegistrationsLoading ? 'Memuat...' : '↻ Perbarui'}
            </button>
          </div>
        </div>

        <div className="approval-note">
          Akun baru menggunakan role Viewer. Pilih role yang sesuai sebelum
          menyetujui akses.
        </div>

        {pendingRegistrationsLoading ? (
          <div className="approval-empty">Memuat daftar pendaftaran...</div>
        ) : pendingRegistrations.length === 0 ? (
          <div className="approval-empty">
            <span className="approval-empty-icon" aria-hidden="true">✓</span>
            <strong>Semua beres</strong>
            <span>Tidak ada pendaftaran yang menunggu persetujuan.</span>
          </div>
        ) : (
          <div className="approval-list">
            {pendingRegistrations.map((item) => (
              <article className="approval-card" key={item.user_id}>
                <div className="approval-user-info">
                  <span className="approval-avatar" aria-hidden="true">
                    {(item.full_name || item.email || '?')
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                  <div>
                    <strong>{item.full_name || 'Pengguna Baru'}</strong>
                    <span>{item.email}</span>
                    <small>Terdaftar {formatDate(item.created_at)}</small>
                  </div>
                </div>
                <div className="approval-actions">
                  <label>
                    Role akun
                    <select
                      value={approvalRoles[item.user_id] || 'viewer'}
                      onChange={(event) =>
                        setApprovalRoles((previous) => ({
                          ...previous,
                          [item.user_id]: event.target.value,
                        }))
                      }
                      disabled={Boolean(approvalActionUserId)}
                    >
                      <option value="viewer">Viewer</option>
                      <option value="staff">Staff</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => handleApproveRegistration(item.user_id)}
                    disabled={Boolean(approvalActionUserId)}
                  >
                    {approvalActionUserId === item.user_id
                      ? 'Memproses...'
                      : 'Setujui'}
                  </button>
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => handleRejectRegistration(item.user_id)}
                    disabled={Boolean(approvalActionUserId)}
                  >
                    Tolak
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    )
  }

  async function handleUpdatePassword(event) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')

    if (newPassword.length < 6) {
      setAuthError('Password minimal 6 karakter.')
      return
    }

    if (newPassword !== confirmPassword) {
      setAuthError('Konfirmasi password tidak cocok.')
      return
    }

    setPasswordResetLoading(true)

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) throw updateError

      // Untuk akun undangan, tandai bahwa pengguna sudah menyelesaikan setup password.
      if (profile?.must_change_password) {
        const { error: setupError } = await supabase.rpc('complete_password_setup')
        if (setupError) {
          throw new Error(
            `Password sudah diperbarui, tetapi status setup belum berhasil disimpan. Coba tekan Simpan Password Baru sekali lagi. Detail: ${setupError.message}`
          )
        }
      }

      setNewPassword('')
      setConfirmPassword('')
      setIsPasswordRecovery(false)
      setAuthNotice('Password berhasil diperbarui. Silakan login menggunakan password baru.')

      // Tutup sesi recovery/setup agar pengguna masuk kembali memakai password barunya.
      const { error: logoutError } = await supabase.auth.signOut()
      if (logoutError) {
        setAuthError(`Password berhasil diperbarui, tetapi sesi belum berhasil ditutup: ${logoutError.message}`)
      }
    } catch (err) {
      setAuthError(`Gagal memperbarui password: ${err.message}`)
    } finally {
      setPasswordResetLoading(false)
    }
  }

  async function handleLogout() {
    setAuthError('')
    const { error: logoutError } = await supabase.auth.signOut()
    if (logoutError) setAuthError(`Gagal keluar: ${logoutError.message}`)
    else {
      setProfile(null)
      setProducts([])
      setTransactions([])
      setActivePage('Dashboard')
      setLoginPassword('')
    }
  }

  const activeProducts = products.filter(
    (product) => product.is_active !== false
  )

  const totalProducts = activeProducts.length

  const totalStock = activeProducts.reduce(
    (total, product) => total + Number(product.current_stock || 0),
    0
  )

  const emptyStock = activeProducts.filter(
    (product) => Number(product.current_stock || 0) <= 0
  ).length

  const lowStock = activeProducts.filter((product) => {
    if (product.minimum_stock == null) return false
    return (
      Number(product.current_stock || 0) > 0 &&
      Number(product.current_stock) <= Number(product.minimum_stock)
    )
  }).length

  const notificationItems = activeProducts
    .filter((product) => {
      const stock = Number(product.current_stock || 0)
      const minimum = Number(product.minimum_stock || 0)
      return stock <= 0 || (product.minimum_stock != null && stock <= minimum)
    })
    .map((product) => ({
      ...product,
      notificationType: Number(product.current_stock || 0) <= 0 ? 'empty' : 'low',
    }))
    .sort((a, b) => {
      if (a.notificationType !== b.notificationType) {
        return a.notificationType === 'empty' ? -1 : 1
      }
      return a.name.localeCompare(b.name, 'id')
    })

  const getNotificationKey = (product) =>
    `${product.id}:${product.notificationType}:${Number(product.current_stock || 0)}:${Number(product.minimum_stock || 0)}`

  const unreadNotificationItems = notificationItems.filter(
    (product) => !readNotificationKeys.has(getNotificationKey(product))
  )

  function markNotificationsAsRead() {
    const keysToRead = notificationItems.map(getNotificationKey)
    const nextReadKeys = new Set([...readNotificationKeys, ...keysToRead])
    setReadNotificationKeys(nextReadKeys)

    if (user?.id) {
      try {
        localStorage.setItem(
          `apg-stocktrack-read-notifications:${user.id}`,
          JSON.stringify([...nextReadKeys])
        )
      } catch {
        // Notifikasi tetap dianggap dibaca selama sesi berjalan jika storage tidak tersedia.
      }
    }
  }

  function toggleNotifications() {
    if (!showNotifications) markNotificationsAsRead()
    setShowNotifications((previous) => !previous)
  }

  const filteredProducts = useMemo(() => {
    const keyword = search.toLowerCase().trim()

    return products.filter((product) =>
      `${product.item_code} ${product.name}`.toLowerCase().includes(keyword)
    )
  }, [products, search])

  function changePage(page) {
    if (page === 'Transaksi Stok' && !canCreateTransactions) return
    setShowNotifications(false)
    setActivePage(page)
    setError('')
    setSuccess('')
    closeModal()
    if (page === 'Riwayat Event') fetchRentalEvents()
    if (page === 'Riwayat Aktivitas') fetchActivityLogs()
    if (page === 'Persetujuan Akun' && isAdmin) fetchPendingRegistrations()
  }

  function openRentalCreateDialog() {
    setRentalEventForm({
      event_name: '',
      client_name: '',
      event_location: '',
      start_date: '',
      end_date: '',
      planned_return_date: '',
      notes: '',
      items: [{ product_id: '', quantity_reserved: '' }],
    })
    setRentalDialog({ type: 'create' })
    setRentalAction('')
    setError('')
    setSuccess('')
  }

  function openRentalManageDialog(rentalEvent, initialAction = '') {
    setRentalDialog({ type: 'manage', event: rentalEvent })
    setRentalAction(initialAction)
    setRentalOutgoingQuantities({})
    setRentalReturnQuantities({})
    setError('')
    setSuccess('')
  }

  function openRentalEditDialog(rentalEvent) {
    if (!canCreateTransactions || !rentalEvent || rentalEvent.status !== 'pending') return

    setRentalEventForm({
      event_name: rentalEvent.event_name || '',
      client_name: rentalEvent.client_name || '',
      event_location: rentalEvent.event_location || '',
      start_date: rentalEvent.start_date || '',
      end_date: rentalEvent.end_date || '',
      planned_return_date: rentalEvent.planned_return_date || '',
      notes: rentalEvent.notes || '',
      items: [],
    })
    setRentalDialog({ type: 'edit', event: rentalEvent })
    setRentalAction('')
    setError('')
    setSuccess('')
  }

  function closeRentalDialog() {
    if (saving) return
    setRentalDialog(null)
    setRentalAction('')
    setRentalOutgoingQuantities({})
    setRentalReturnQuantities({})
    setError('')
  }

  function updateRentalEventForm(event) {
    const { name, value } = event.target
    setRentalEventForm((previous) => ({ ...previous, [name]: value }))
  }

  function updateRentalEventItem(index, field, value) {
    setRentalEventForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }))
  }

  function addRentalEventItem() {
    setRentalEventForm((previous) => ({
      ...previous,
      items: [...previous.items, { product_id: '', quantity_reserved: '' }],
    }))
  }

  function removeRentalEventItem(index) {
    setRentalEventForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  async function handleCreateRentalEvent(event) {
    event.preventDefault()
    if (!canCreateTransactions || saving) return
    setError('')
    setSuccess('')

    const { start_date, end_date, planned_return_date: plannedReturnDate } =
      rentalEventForm
    if (
      !start_date ||
      !end_date ||
      !plannedReturnDate ||
      end_date < start_date ||
      plannedReturnDate < end_date
    ) {
      setError('Tanggal rencana pengembalian harus setelah atau sama dengan tanggal event, dan tanggal selesai tidak boleh sebelum tanggal mulai.')
      return
    }

    if (!rentalEventForm.event_name.trim() || !rentalEventForm.client_name.trim()) {
      setError('Nama event dan nama klien wajib diisi.')
      return
    }

    const productIds = rentalEventForm.items.map((item) => item.product_id)
    if (
      rentalEventForm.items.length === 0 ||
      productIds.some((productId) => !productId)
    ) {
      setError('Pilih minimal satu perlengkapan untuk event.')
      return
    }
    if (new Set(productIds).size !== productIds.length) {
      setError('Perlengkapan yang sama tidak boleh ditambahkan lebih dari sekali.')
      return
    }

    const items = rentalEventForm.items.map((item) => ({
      product_id: item.product_id,
      quantity_reserved: Number(item.quantity_reserved),
    }))
    if (
      items.some(
        (item) =>
          !Number.isFinite(item.quantity_reserved) ||
          item.quantity_reserved <= 0
      )
    ) {
      setError('Jumlah perlengkapan harus lebih dari 0.')
      return
    }

    setSaving(true)
    let createdEvent
    try {
      const { data, error: eventError } = await supabase
        .from('rental_events')
        .insert({
          event_name: rentalEventForm.event_name.trim(),
          client_name: rentalEventForm.client_name.trim(),
          event_location: rentalEventForm.event_location.trim() || null,
          start_date,
          end_date,
          planned_return_date: plannedReturnDate,
          notes: rentalEventForm.notes.trim() || null,
          created_by: user.id,
        })
        .select('id')
        .single()

      if (eventError) throw eventError
      createdEvent = data

      const { error: itemsError } = await supabase
        .from('rental_event_items')
        .insert(
          items.map((item) => ({
            event_id: createdEvent.id,
            product_id: item.product_id,
            quantity_reserved: item.quantity_reserved,
          }))
        )

      if (itemsError) {
        const { error: rollbackError } = await supabase
          .from('rental_events')
          .delete()
          .eq('id', createdEvent.id)
          .eq('status', 'pending')

        if (rollbackError) {
          throw new Error(
            `Event ${createdEvent.id} sudah tersimpan, tetapi perlengkapan gagal disimpan (${itemsError.message}) dan pembatalan event sementara juga gagal (${rollbackError.message}).`
          )
        }
        throw itemsError
      }

      setRentalDialog(null)
      setSuccess(`Event "${rentalEventForm.event_name.trim()}" berhasil dibuat dengan status Pending.`)
      const eventsLoaded = await fetchRentalEvents()
      if (!eventsLoaded) {
        setError('Event berhasil dibuat, tetapi daftar event gagal dimuat ulang.')
      }
    } catch (err) {
      setError(`Gagal membuat event: ${err.message}`)
      if (createdEvent) await fetchRentalEvents()
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdateRentalEvent(event) {
    event.preventDefault()
    const rentalEvent = rentalDialog?.event
    if (!canCreateTransactions || saving || !rentalEvent || rentalEvent.status !== 'pending') return

    const {
      event_name,
      client_name,
      start_date,
      end_date,
      planned_return_date: plannedReturnDate,
    } = rentalEventForm

    if (!event_name.trim() || !client_name.trim()) {
      setError('Nama event dan nama klien wajib diisi.')
      return
    }
    if (!start_date || !end_date || !plannedReturnDate || end_date < start_date || plannedReturnDate < end_date) {
      setError('Periksa kembali tanggal event dan rencana pengembalian.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { data: updatedEvent, error: updateError } = await supabase
        .from('rental_events')
        .update({
          event_name: event_name.trim(),
          client_name: client_name.trim(),
          event_location: rentalEventForm.event_location.trim() || null,
          start_date,
          end_date,
          planned_return_date: plannedReturnDate,
          notes: rentalEventForm.notes.trim() || null,
        })
        .eq('id', rentalEvent.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()

      if (updateError) throw updateError
      if (!updatedEvent) throw new Error('Event tidak ditemukan atau statusnya sudah berubah. Muat ulang daftar event lalu coba lagi.')

      setRentalDialog(null)
      setSuccess(`Informasi event "${event_name.trim()}" berhasil diperbarui.`)
      const eventsLoaded = await fetchRentalEvents()
      if (!eventsLoaded) setError('Event diperbarui, tetapi daftar event gagal dimuat ulang.')
    } catch (err) {
      setError(`Gagal memperbarui event: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleConfirmRentalEvent(rentalEvent) {
    if (!canCreateTransactions || saving || rentalEvent.status !== 'pending') {
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { error: confirmError } = await supabase.rpc(
        'confirm_rental_event',
        { p_event_id: rentalEvent.id }
      )
      if (confirmError) throw confirmError

      setSuccess(`Reservasi "${rentalEvent.event_name}" berhasil dikonfirmasi.`)
      setRentalDialog(null)
      const eventsLoaded = await fetchRentalEvents()
      if (!eventsLoaded) {
        setError('Reservasi berhasil dikonfirmasi, tetapi daftar event gagal dimuat ulang.')
      }
    } catch (err) {
      setError(`Gagal mengonfirmasi reservasi: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleCancelRentalEvent(rentalEvent) {
    if (
      !canCreateTransactions ||
      saving ||
      !rentalEvent ||
      !['pending', 'confirmed', 'ongoing'].includes(rentalEvent.status)
    ) {
      return
    }

    const confirmed = window.confirm(
      `Batalkan seluruh event "${rentalEvent.event_name}"? Event akan tetap tersimpan di Daftar Event dengan status Cancelled. Jika masih ada barang keluar yang belum dipertanggungjawabkan, sistem akan menolak pembatalan agar stok tidak berubah secara keliru.`
    )
    if (!confirmed) return

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { error: cancelError } = await supabase.rpc(
        'cancel_rental_event',
        { p_event_id: rentalEvent.id }
      )
      if (cancelError) throw cancelError

      setRentalDialog(null)
      setSuccess(`Event "${rentalEvent.event_name}" berhasil dibatalkan.`)
      const eventsLoaded = await fetchRentalEvents()
      if (!eventsLoaded) {
        setError('Event berhasil dibatalkan, tetapi daftar event gagal dimuat ulang.')
      }
    } catch (err) {
      setError(`Gagal membatalkan event: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleProcessRentalOutgoing(event) {
    event.preventDefault()
    const rentalEvent = rentalDialog?.event
    if (
      !canCreateTransactions ||
      saving ||
      !rentalEvent ||
      !['confirmed', 'ongoing'].includes(rentalEvent.status)
    ) {
      return
    }

    const allOutgoingItems = (rentalEvent.rental_event_items || []).map((item) => ({
        rental_item_id: Number(item.id),
        quantity: Number(rentalOutgoingQuantities[item.id] || 0),
        remaining:
          Number(item.quantity_reserved) - Number(item.quantity_out || 0),
      }))
    const outgoingItems = allOutgoingItems.filter((item) => item.quantity > 0)

    if (
      outgoingItems.length === 0 ||
      allOutgoingItems.some(
        (item) =>
          !Number.isFinite(item.quantity) ||
          item.quantity < 0 ||
          item.quantity > item.remaining
      )
    ) {
      setError('Masukkan jumlah barang keluar yang valid dan tidak melebihi sisa reservasi.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { error: outgoingError } = await supabase.rpc(
        'process_rental_event_outgoing',
        {
          p_event_id: rentalEvent.id,
          p_items: outgoingItems.map(({ rental_item_id, quantity }) => ({
            rental_item_id,
            quantity,
          })),
        }
      )
      if (outgoingError) throw outgoingError

      setSuccess(`Barang keluar untuk event "${rentalEvent.event_name}" berhasil dicatat.`)
      setRentalDialog(null)
      const [eventsLoaded, productsLoaded] = await Promise.all([
        fetchRentalEvents(),
        fetchProducts().then(() => true).catch((err) => {
          setError(`Barang keluar tercatat, tetapi stok gagal dimuat ulang: ${err.message}`)
          return false
        }),
      ])
      if (!eventsLoaded) {
        setError('Barang keluar tercatat, tetapi daftar event gagal dimuat ulang.')
      } else if (!productsLoaded) {
        setSuccess('')
      }
    } catch (err) {
      setError(`Gagal mencatat barang keluar: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleProcessRentalReturn(event) {
    event.preventDefault()
    const rentalEvent = rentalDialog?.event
    if (
      !canCreateTransactions ||
      saving ||
      !rentalEvent ||
      !['confirmed', 'ongoing'].includes(rentalEvent.status)
    ) {
      return
    }

    const allReturnItems = (rentalEvent.rental_event_items || []).map((item) => {
      const values = rentalReturnQuantities[item.id] || {}
      return {
        rental_item_id: Number(item.id),
        quantity_good: Number(values.quantity_good || 0),
        quantity_damaged: Number(values.quantity_damaged || 0),
        quantity_lost: Number(values.quantity_lost || 0),
        notes: values.notes?.trim() || null,
        remaining:
          Number(item.quantity_out || 0) -
          (item.rental_item_returns || []).reduce(
            (total, returnedItem) =>
              total +
              Number(returnedItem.quantity_good || 0) +
              Number(returnedItem.quantity_damaged || 0) +
              Number(returnedItem.quantity_lost || 0),
            0
          ),
      }
    })
    const returnItems = allReturnItems.filter(
      (item) =>
        item.quantity_good > 0 ||
        item.quantity_damaged > 0 ||
        item.quantity_lost > 0
    )

    if (
      returnItems.length === 0 ||
      allReturnItems.some((item) => {
        const total =
          item.quantity_good + item.quantity_damaged + item.quantity_lost
        return (
          !Number.isFinite(total) ||
          item.quantity_good < 0 ||
          item.quantity_damaged < 0 ||
          item.quantity_lost < 0 ||
          total > item.remaining
        )
      })
    ) {
      setError('Masukkan jumlah pengembalian yang valid dan tidak melebihi jumlah yang belum dipertanggungjawabkan.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { error: returnError } = await supabase.rpc(
        'process_rental_event_return',
        {
          p_event_id: rentalEvent.id,
          p_items: returnItems.map(
            ({
              rental_item_id,
              quantity_good,
              quantity_damaged,
              quantity_lost,
              notes,
            }) => ({
              rental_item_id,
              quantity_good,
              quantity_damaged,
              quantity_lost,
              notes,
            })
          ),
        }
      )
      if (returnError) throw returnError

      setSuccess(`Pengembalian event "${rentalEvent.event_name}" berhasil dicatat.`)
      setRentalDialog(null)
      const [eventsLoaded, productsLoaded] = await Promise.all([
        fetchRentalEvents(),
        fetchProducts().then(() => true).catch((err) => {
          setError(`Pengembalian tercatat, tetapi stok gagal dimuat ulang: ${err.message}`)
          return false
        }),
      ])
      if (!eventsLoaded) {
        setError('Pengembalian tercatat, tetapi daftar event gagal dimuat ulang.')
      } else if (!productsLoaded) {
        setSuccess('')
      }
    } catch (err) {
      setError(`Gagal mencatat pengembalian: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  function openDetailModal(product) {
    setSelectedProduct(product)
    setModalType('detail')
    setError('')
  }

  function openEditModal(product) {
    setSelectedProduct(product)
    setFormProduct({
      item_code: product.item_code || '',
      name: product.name || '',
      unit: product.unit || '',
      minimum_stock: product.minimum_stock ?? '',
    })
    setModalType('edit')
    setError('')
  }

  function closeModal() {
    setModalType('')
    setSelectedProduct(null)
  }

  function updateProductForm(event) {
    const { name, value } = event.target
    setFormProduct((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // TAMBAH DAN EDIT BARANG DENGAN VALIDASI KODE UNIK
  async function handleSaveProduct(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const itemCode = formProduct.item_code.trim().toUpperCase()
    const name = formProduct.name.trim()
    const unit = formProduct.unit.trim()

    if (!itemCode || !name || !unit) {
      setError('Kode, nama, dan satuan barang wajib diisi.')
      return
    }

    // Mengecek kode barang yang sudah digunakan.
    // Tidak membandingkan data barang itu sendiri ketika sedang edit.
    const duplicateCode = products.some((product) => {
      const existingCode = String(product.item_code || '')
        .trim()
        .toUpperCase()

      const sameCode = existingCode === itemCode
      const isDifferentProduct =
        modalType === 'add' || product.id !== selectedProduct?.id

      return sameCode && isDifferentProduct
    })

    if (duplicateCode) {
      setError(
        `Kode barang ${itemCode} sudah digunakan. Silakan gunakan kode lain.`
      )
      return
    }

    if (
      formProduct.minimum_stock !== '' &&
      (!Number.isFinite(Number(formProduct.minimum_stock)) ||
        Number(formProduct.minimum_stock) < 0)
    ) {
      setError('Stok minimum harus berupa angka nol atau lebih.')
      return
    }

    setSaving(true)

    try {
      const productData = {
        item_code: itemCode,
        name,
        unit,
        minimum_stock:
          formProduct.minimum_stock === ''
            ? null
            : Number(formProduct.minimum_stock),
      }

      if (modalType === 'add') {
        const { error } = await supabase
          .from('products')
          .insert({
            ...productData,
            current_stock: 0,
            is_active: true,
          })

        if (error) throw error

        setSuccess('Barang baru berhasil ditambahkan.')
      } else if (modalType === 'edit' && selectedProduct) {
        const { error } = await supabase
          .from('products')
          .update(productData)
          .eq('id', selectedProduct.id)

        if (error) throw error

        setSuccess('Data barang berhasil diperbarui.')
      }

      closeModal()
      await fetchProducts()
    } catch (err) {
      if (err.code === '23505') {
        setError(
          `Kode barang ${itemCode} sudah terdaftar. Silakan gunakan kode lain.`
        )
      } else {
        setError(err.message)
      }
    } finally {
      setSaving(false)
    }
  }

  // NONAKTIFKAN ATAU AKTIFKAN KEMBALI BARANG
  async function handleToggleProductActive() {
    if (!selectedProduct || saving) return

    const isCurrentlyActive = selectedProduct.is_active !== false
    const currentStock = Number(selectedProduct.current_stock || 0)

    if (isCurrentlyActive && currentStock > 0) {
      setError(
        'Barang belum bisa dinonaktifkan karena stok masih tersedia. Keluarkan atau selesaikan stok melalui Transaksi Stok terlebih dahulu.'
      )
      return
    }

    const action = isCurrentlyActive
      ? 'menonaktifkan'
      : 'mengaktifkan kembali'

    const confirmed = window.confirm(
      `Apakah kamu yakin ingin ${action} barang "${selectedProduct.name}" (${selectedProduct.item_code})?`
    )

    if (!confirmed) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { data, error } = await supabase
        .from('products')
        .update({ is_active: !isCurrentlyActive })
        .eq('id', selectedProduct.id)
        .select('id, is_active')
        .single()

      if (error) throw error

      if (!data) {
        throw new Error(
          'Perubahan status barang tidak berhasil dikonfirmasi.'
        )
      }

      closeModal()

      setSuccess(
        isCurrentlyActive
          ? 'Barang berhasil dinonaktifkan. Riwayat transaksi tetap tersimpan.'
          : 'Barang berhasil diaktifkan kembali.'
      )

      await fetchProducts()
    } catch (err) {
      setError(`Gagal mengubah status barang: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  // HAPUS BARANG SECARA PERMANEN
  async function handleDeleteProduct() {
    if (!isAdmin || !selectedProduct || saving) return

    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus barang "${selectedProduct.name}" (${selectedProduct.item_code}) secara permanen?\n\nData yang sudah dihapus tidak dapat dikembalikan.`
    )

    if (!confirmed) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error: deleteError } = await supabase.rpc('delete_product', {
        p_product_id: selectedProduct.id,
      })

      if (deleteError) throw deleteError

      const deletedProductName = selectedProduct.name

      closeModal()
      setSuccess(`Barang "${deletedProductName}" berhasil dihapus secara permanen.`)
      await fetchProducts()
    } catch (err) {
      setError(`Gagal menghapus barang: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  function openTransactionDetail(transaction) {
    setSelectedHistoryTransaction(transaction)
    setError('')
  }

  function openTransactionDialog() {
    if (!canCreateTransactions) return
    setError('')
    setSuccess('')
    setShowTransactionDialog(true)
  }

  function closeTransactionDialog() {
    if (saving) return
    setShowTransactionDialog(false)
    setError('')
  }

  function closeTransactionDetail() {
    setSelectedHistoryTransaction(null)
  }


  // MEMBUAT TRANSAKSI STOK
  async function handleCreateTransaction(event) {
    event.preventDefault()
    if (!canCreateTransactions || saving) return
    setError('')
    setSuccess('')

    const quantity = Number(transactionQuantity)
    const isNewProduct =
      transactionType === 'incoming' &&
      isAdmin &&
      transactionProductMode === 'new'
    let product = products.find(
      (item) => String(item.id) === String(transactionProduct)
    )

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Jumlah transaksi harus lebih dari 0.')
      return
    }

    let newProductData = null
    if (isNewProduct) {
      if (transactionType !== 'incoming' || !isAdmin) {
        setError('Hanya Admin yang dapat membuat barang baru melalui transaksi masuk.')
        return
      }

      const itemCode = newTransactionProduct.item_code.trim().toUpperCase()
      const name = newTransactionProduct.name.trim()
      const unit = newTransactionProduct.unit.trim()
      const minimumStock = newTransactionProduct.minimum_stock

      if (!itemCode || !name || !unit) {
        setError('Kode, nama, dan satuan barang baru wajib diisi.')
        return
      }

      if (
        products.some(
          (item) => String(item.item_code || '').trim().toUpperCase() === itemCode
        )
      ) {
        setError(`Kode barang ${itemCode} sudah digunakan. Silakan gunakan kode lain.`)
        return
      }

      if (
        minimumStock !== '' &&
        (!Number.isFinite(Number(minimumStock)) || Number(minimumStock) < 0)
      ) {
        setError('Stok minimum harus berupa angka nol atau lebih.')
        return
      }

      newProductData = {
        item_code: itemCode,
        name,
        unit,
        minimum_stock: minimumStock === '' ? null : Number(minimumStock),
      }
    } else {
      if (!product) {
        setError('Silakan pilih barang terlebih dahulu.')
        return
      }

      if (product.is_active === false) {
        setError('Barang tersebut sudah tidak aktif.')
        return
      }
    }

    if (
      transactionType === 'outgoing' &&
      quantity > Number(product?.current_stock || 0)
    ) {
      setError(
        `Stok ${product?.name} tidak mencukupi. Stok saat ini: ${formatNumber(product?.current_stock)}.`
      )
      return
    }

    setSaving(true)
    let createdNewProduct = false
    let transactionPosted = false
    let createdProductName = ''

    try {
      if (newProductData) {
        const { data: createdProduct, error: productError } = await supabase
          .from('products')
          .insert({
            ...newProductData,
            current_stock: 0,
            is_active: true,
          })
          .select('id, item_code, name, unit, current_stock, minimum_stock, is_active')
          .single()

        if (productError) throw productError

        product = createdProduct
        createdNewProduct = true
        createdProductName = createdProduct.name
        setProducts((currentProducts) =>
          [...currentProducts, createdProduct].sort((first, second) =>
            first.item_code.localeCompare(second.item_code)
          )
        )
        setTransactionProduct(String(createdProduct.id))
        setTransactionProductMode('existing')
        setNewTransactionProduct({
          item_code: '',
          name: '',
          unit: '',
          minimum_stock: '',
        })
      }

      const transactionCode = `TRX-${Date.now()}`

      const { data: transaction, error: transactionError } =
        await supabase
          .from('stock_transactions')
          .insert({
            user_id: user.id,
            transaction_code: transactionCode,
            transaction_date: transactionDate,
            transaction_type: transactionType,
            status: 'draft',
            notes: transactionNotes || null,
          })
          .select()
          .single()

      if (transactionError) throw transactionError

      const { error: itemError } = await supabase
        .from('stock_transaction_items')
        .insert({
          transaction_id: transaction.id,
          product_id: product.id,
          quantity,
        })

      if (itemError) throw itemError

      const { error: postingError } = await supabase
        .from('stock_transactions')
        .update({ status: 'posted' })
        .eq('id', transaction.id)

      if (postingError) throw postingError
      transactionPosted = true

      setSuccess(
        `Transaksi ${transactionCode} berhasil disimpan dan stok telah diperbarui.`
      )

      setTransactionProduct('')
      setTransactionProductMode('new')
      setTransactionQuantity('')
      setTransactionNotes('')
      setNewTransactionProduct({
        item_code: '',
        name: '',
        unit: '',
        minimum_stock: '',
      })

      await Promise.all([fetchProducts(), fetchTransactions()])
    } catch (err) {
      if (createdNewProduct && !transactionPosted) {
        setError(
          `Barang "${createdProductName}" sudah dibuat, tetapi transaksi masuk gagal: ${err.message}. Barang tersimpan dengan stok 0; pilih barang tersebut dan simpan transaksi masuk lagi.`
        )
      } else if (err.code === '23505' && newProductData) {
        setError(`Kode barang ${newProductData.item_code} sudah terdaftar.`)
      } else {
        setError(err.message)
      }
    } finally {
      setSaving(false)
    }
  }

  function renderStatus(product) {
    if (product.is_active === false) {
      return <span className="status-badge low">Tidak Aktif</span>
    }

    const stock = Number(product.current_stock || 0)
    const minimum = product.minimum_stock

    if (stock <= 0) {
      return <span className="status-badge empty">Habis</span>
    }

    if (minimum != null && stock <= Number(minimum)) {
      return <span className="status-badge low">Menipis</span>
    }

    return <span className="status-badge available">Tersedia</span>
  }

  // TABEL DATA BARANG
  function renderProductTable(data, startIndex = 0) {
    if (loading) {
      return <p className="loading-text">Sedang mengambil data barang...</p>
    }

    if (!data.length) {
      return <p className="loading-text">Tidak ada data barang ditemukan.</p>
    }

    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Kode Barang</th>
              <th>Nama Barang</th>
              <th>Satuan</th>
              <th>Stok Saat Ini</th>
              <th>Stok Minimum</th>
              <th>Status</th>
              <th>Detail</th>
            </tr>
          </thead>

          <tbody>
            {data.map((product, index) => (
              <tr key={product.id}>
                <td>{startIndex + index + 1}</td>
                <td className="item-code">{product.item_code}</td>
                <td>{product.name}</td>
                <td>{product.unit || '-'}</td>
                <td className="stock-number">
                  {formatNumber(product.current_stock)}
                </td>
                <td>
                  {product.minimum_stock == null
                    ? '-'
                    : formatNumber(product.minimum_stock)}
                </td>
                <td>{renderStatus(product)}</td>
                <td>
                  <button
                    type="button"
                    className="refresh-button"
                    onClick={() => openDetailModal(product)}
                  >
                    Lihat
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  // DASHBOARD
  function renderDashboard() {
    const dashboardProducts = filteredProducts
      .filter((product) => product.is_active !== false)
      .slice(0, 10)

    return (
      <>
        <section className="welcome dashboard-welcome">
          <div>
            <h2>Selamat datang di APG StockTrack</h2>
            <p>Pantau persediaan dan aktivitas stok barang dengan mudah.</p>
          </div>
          <div className="dashboard-hero-art" aria-hidden="true">
            <span className="hero-sparkle sparkle-one">✦</span>
            <span className="hero-sparkle sparkle-two">✦</span>
            <span className="hero-check">✓</span>
            <span className="hero-box hero-box-back" />
            <span className="hero-box hero-box-left" />
            <span className="hero-box hero-box-right" />
            <span className="hero-box hero-box-front" />
          </div>
        </section>

        <section className="stats-grid">
          <article className="stat-card stat-products">
            <div className="stat-icon purple">▦</div>
            <div className="stat-copy">
              <p>Total Jenis Barang</p>
              <h2>{loading ? '...' : totalProducts}</h2>
              <span>Barang aktif</span>
            </div>
            <svg className="stat-sparkline" viewBox="0 0 64 36" aria-hidden="true">
              <path d="M3 28 17 16l11 8 13-16 10 8 10-10" />
              <circle cx="61" cy="6" r="3" />
            </svg>
            <span className="stat-pill green">Barang tersedia</span>
          </article>

          <article className="stat-card stat-total">
            <div className="stat-icon blue">▣</div>
            <div className="stat-copy">
              <p>Total Stok</p>
              <h2>{loading ? '...' : formatNumber(totalStock)}</h2>
              <span>Akumulasi stok</span>
            </div>
            <svg className="stat-sparkline blue-line" viewBox="0 0 64 36" aria-hidden="true">
              <path d="M3 29 18 18l10 4 14-14 10 9 9-11" />
              <path className="trend-arrow" d="M53 6h8v8" />
            </svg>
          </article>

          <article className="stat-card stat-empty">
            <div className="stat-icon red">!</div>
            <div className="stat-copy">
              <p>Stok Habis</p>
              <h2>{loading ? '...' : emptyStock}</h2>
              <span>Stok nol atau kurang</span>
            </div>
            <span className={`stat-pill ${emptyStock ? 'red-pill' : 'green'}`}>
              {emptyStock ? 'Perlu Restock' : 'Aman'}
            </span>
          </article>

          <article className="stat-card stat-low">
            <div className="stat-icon orange">⚠</div>
            <div className="stat-copy">
              <p>Stok Menipis</p>
              <h2>{loading ? '...' : lowStock}</h2>
              <span>Berdasarkan batas minimum</span>
            </div>
            <span className={`stat-pill ${lowStock ? 'yellow-pill' : 'green'}`}>
              {lowStock ? 'Segera Dipesan' : 'Aman'}
            </span>
          </article>
        </section>

        <section className="table-section">
          <div className="section-heading">
            <div>
              <h2>Daftar Barang</h2>
              <p>Data persediaan barang dari database APG.</p>
            </div>
            <button
              className="primary-button dashboard-view-all"
              type="button"
              onClick={() => changePage('Data Barang')}
            >
              Lihat Semua Barang <span aria-hidden="true">→</span>
            </button>
          </div>

          {renderProductTable(dashboardProducts)}
        </section>
      </>
    )
  }

  // HALAMAN DATA BARANG
  function renderProductPage() {
    const statusCounts = {
      all: filteredProducts.length,
      available: filteredProducts.filter((product) => {
        if (product.is_active === false) return false
        const stock = Number(product.current_stock || 0)
        return stock > 0 &&
          (product.minimum_stock == null || stock > Number(product.minimum_stock))
      }).length,
      low: filteredProducts.filter((product) => {
        const stock = Number(product.current_stock || 0)
        return product.is_active !== false &&
          stock > 0 &&
          product.minimum_stock != null &&
          stock <= Number(product.minimum_stock)
      }).length,
      empty: filteredProducts.filter((product) =>
        product.is_active !== false && Number(product.current_stock || 0) <= 0
      ).length,
    }
    const statusFilteredProducts = filteredProducts.filter((product) => {
      if (productStatusFilter === 'all') return true
      if (product.is_active === false) return false

      const stock = Number(product.current_stock || 0)
      if (productStatusFilter === 'empty') return stock <= 0
      if (productStatusFilter === 'low') {
        return stock > 0 &&
          product.minimum_stock != null &&
          stock <= Number(product.minimum_stock)
      }
      return stock > 0 &&
        (product.minimum_stock == null || stock > Number(product.minimum_stock))
    })
    const pageSize = 5
    const totalPages = Math.ceil(statusFilteredProducts.length / pageSize)
    const currentPage = Math.min(productPage, Math.max(totalPages, 1))
    const pageStartIndex = (currentPage - 1) * pageSize
    const paginatedProducts = statusFilteredProducts.slice(
      pageStartIndex,
      pageStartIndex + pageSize
    )
    const pageNumbers = Array.from(new Set([
      1,
      currentPage - 1,
      currentPage,
      currentPage + 1,
      totalPages,
    ].filter((page) => page >= 1 && page <= totalPages))).sort((a, b) => a - b)
    const productFilters = [
      { key: 'all', label: 'Semua' },
      { key: 'available', label: 'Tersedia' },
      { key: 'low', label: 'Menipis' },
      { key: 'empty', label: 'Habis' },
    ]

    return (
      <section className="product-page">
        <div className="section-heading product-heading product-page-heading">
          <div>
            <p>Daftar seluruh barang yang terdaftar di database APG.</p>
          </div>

          {canCreateTransactions && (
            <button
              type="button"
              className="primary-button"
              onClick={openTransactionDialog}
            >
              Transaksi Stok
            </button>
          )}
        </div>

        <section className="product-summary-grid" aria-label="Ringkasan stok barang">
          <article className="product-summary-card total">
            <span className="product-summary-icon">⬡</span>
            <div>
              <span>Total Item</span>
              <strong>{loading ? '...' : totalProducts} barang</strong>
              <small>Terdaftar di sistem</small>
            </div>
          </article>
          <article className="product-summary-card low">
            <span className="product-summary-icon">!</span>
            <div>
              <span>Stok Menipis</span>
              <strong>{loading ? '...' : lowStock} barang</strong>
              <small>Perlu restock segera</small>
            </div>
          </article>
          <article className="product-summary-card empty">
            <span className="product-summary-icon">!</span>
            <div>
              <span>Stok Habis</span>
              <strong>{loading ? '...' : emptyStock} barang</strong>
              <small>Kosong / 0 unit</small>
            </div>
          </article>
        </section>

        <div className="product-toolbar">
          <label className="product-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Cari kode atau nama barang..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setProductPage(1)
              }}
            />
          </label>
          <div className="product-status-filters" aria-label="Filter status barang">
            {productFilters.map((filter) => (
              <button
                type="button"
                key={filter.key}
                className={productStatusFilter === filter.key ? 'active' : ''}
                aria-pressed={productStatusFilter === filter.key}
                onClick={() => {
                  setProductStatusFilter(filter.key)
                  setProductPage(1)
                }}
              >
                {filter.label} ({statusCounts[filter.key]})
              </button>
            ))}
          </div>
        </div>

        <section className="product-table-card">
          {renderProductTable(paginatedProducts, pageStartIndex)}
          {!loading && statusFilteredProducts.length > 0 && (
            <div className="product-pagination">
              <span>
                Menampilkan {pageStartIndex + 1}–{Math.min(pageStartIndex + pageSize, statusFilteredProducts.length)} dari {statusFilteredProducts.length} barang
              </span>
              <div className="product-pagination-controls">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setProductPage(currentPage - 1)}
                >
                  Previous
                </button>
                {pageNumbers.flatMap((page, index) => {
                  const previousPage = pageNumbers[index - 1]
                  const gap = previousPage && page - previousPage > 1
                  return [
                    gap ? (
                      <span className="pagination-ellipsis" key={`ellipsis-${page}`}>
                        …
                      </span>
                    ) : null,
                    <button
                      type="button"
                      key={page}
                      className={page === currentPage ? 'active' : ''}
                      aria-current={page === currentPage ? 'page' : undefined}
                      onClick={() => setProductPage(page)}
                    >
                      {page}
                    </button>,
                  ]
                })}
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setProductPage(currentPage + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </section>
    )
  }

  // HALAMAN TRANSAKSI STOK
  function renderTransactionPage({ inDialog = false } = {}) {
    const isNewProduct =
      transactionType === 'incoming' &&
      isAdmin &&
      transactionProductMode === 'new'
    const selectedTransactionProduct = products.find(
      (product) => String(product.id) === String(transactionProduct)
    )
    const startingStock = Number(selectedTransactionProduct?.current_stock || 0)
    const transactionTypeLabels = {
      incoming: 'Barang Masuk',
      outgoing: 'Barang Keluar',
      return: 'Retur Barang',
    }

    function adjustTransactionQuantity(amount) {
      setTransactionQuantity((currentValue) => {
        const nextValue = Math.max(
          0,
          Number(((Number(currentValue) || 0) + amount).toFixed(2))
        )
        return nextValue === 0 ? '' : String(nextValue)
      })
    }

    return (
      <div className="transaction-workspace">
        <section className="transaction-card">
          <div className="transaction-card-heading">
            <div>
              <span className="transaction-eyebrow">INVENTARIS APG</span>
              <h2 id={inDialog ? 'transaction-dialog-title' : undefined}>
                Formulir Transaksi
              </h2>
              <p>Catat pergerakan barang dengan data stok terbaru.</p>
            </div>
            {inDialog && (
              <button
                type="button"
                className="modal-close"
                onClick={closeTransactionDialog}
                aria-label="Tutup formulir transaksi"
                disabled={saving}
              >
                ×
              </button>
            )}
          </div>

          <form
            className="transaction-form transaction-form-redesign"
            onSubmit={handleCreateTransaction}
          >
            <fieldset className="transaction-type-field">
              <legend>Jenis Transaksi</legend>
              <div className="transaction-type-toggle">
                {Object.entries(transactionTypeLabels).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    className={transactionType === type ? 'selected' : ''}
                    aria-pressed={transactionType === type}
                    onClick={() => {
                      setTransactionType(type)
                      if (type !== 'incoming' && isNewProduct) {
                        setTransactionProduct('')
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <label>
              Tanggal Transaksi
              <input
                type="date"
                value={transactionDate}
                onChange={(event) => setTransactionDate(event.target.value)}
                required
              />
            </label>

            {transactionType === 'incoming' && isAdmin && (
              <fieldset className="transaction-type-field transaction-product-mode">
                <legend>Barang Masuk Untuk</legend>
                <div className="transaction-type-toggle">
                  <button
                    type="button"
                    className={transactionProductMode === 'new' ? 'selected' : ''}
                    aria-pressed={transactionProductMode === 'new'}
                    onClick={() => {
                      setTransactionProductMode('new')
                      setTransactionProduct('')
                    }}
                  >
                    Barang Baru
                  </button>
                  <button
                    type="button"
                    className={transactionProductMode === 'existing' ? 'selected' : ''}
                    aria-pressed={transactionProductMode === 'existing'}
                    onClick={() => setTransactionProductMode('existing')}
                  >
                    Barang Terdaftar
                  </button>
                </div>
              </fieldset>
            )}

            {isNewProduct ? (
              <div className="transaction-new-product-fields">
                <p className="transaction-new-product-note">
                  Isi identitas barang baru dan jumlah stok yang masuk.
                </p>
                <label>
                  Kode Barang
                  <input
                    value={newTransactionProduct.item_code}
                    onChange={(event) =>
                      setNewTransactionProduct((previous) => ({
                        ...previous,
                        item_code: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  Nama Barang
                  <input
                    value={newTransactionProduct.name}
                    onChange={(event) =>
                      setNewTransactionProduct((previous) => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  Satuan
                  <input
                    value={newTransactionProduct.unit}
                    onChange={(event) =>
                      setNewTransactionProduct((previous) => ({
                        ...previous,
                        unit: event.target.value,
                      }))
                    }
                    placeholder="Contoh: unit, pcs, meter"
                    required
                  />
                </label>
                <label>
                  Stok Minimum
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newTransactionProduct.minimum_stock}
                    onChange={(event) =>
                      setNewTransactionProduct((previous) => ({
                        ...previous,
                        minimum_stock: event.target.value,
                      }))
                    }
                    placeholder="Opsional"
                  />
                </label>
              </div>
            ) : (
              <label>
                Pilih Barang
                <select
                  value={transactionProduct}
                  onChange={(event) => setTransactionProduct(event.target.value)}
                  required
                >
                  <option value="">-- Pilih barang --</option>
                  {activeProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.item_code} - {product.name}
                    </option>
                  ))}
                </select>
                <span className="transaction-stock-hint">
                  {selectedTransactionProduct
                    ? `Stok tersedia: ${formatNumber(startingStock)} ${selectedTransactionProduct.unit || 'unit'}`
                    : 'Pilih barang untuk melihat stok tersedia'}
                </span>
              </label>
            )}

            <label>
              Jumlah
              <div className="transaction-quantity-control">
                <button
                  type="button"
                  aria-label="Kurangi jumlah"
                  onClick={() => adjustTransactionQuantity(-1)}
                  disabled={!transactionQuantity}
                >
                  −
                </button>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Masukkan jumlah"
                  value={transactionQuantity}
                  onChange={(event) => setTransactionQuantity(event.target.value)}
                  required
                />
                <span>
                  {selectedTransactionProduct?.unit ||
                    (isNewProduct ? newTransactionProduct.unit : '') ||
                    'unit'}
                </span>
                <button
                  type="button"
                  aria-label="Tambah jumlah"
                  onClick={() => adjustTransactionQuantity(1)}
                >
                  +
                </button>
              </div>
            </label>

            <label>
              Catatan
              <textarea
                rows="3"
                placeholder="Tambahkan catatan transaksi (opsional)"
                value={transactionNotes}
                onChange={(event) => setTransactionNotes(event.target.value)}
              />
            </label>

            <button
              className="transaction-submit-button"
              type="submit"
              disabled={saving || !canCreateTransactions}
            >
              {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
            </button>
            <p className="transaction-form-note">
              Stok akan diperbarui setelah transaksi berhasil disimpan.
            </p>
          </form>
        </section>
      </div>
    )
  }

  function renderTransactionDialog() {
    if (!showTransactionDialog) return null

    return (
      <div
        className="modal-overlay transaction-form-overlay"
        role="presentation"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) {
            closeTransactionDialog()
          }
        }}
      >
        <section
          className="product-modal transaction-form-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transaction-dialog-title"
        >
          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="success-message" role="status">
              {success}
            </div>
          )}
          {renderTransactionPage({ inDialog: true })}
        </section>
      </div>
    )
  }

  // HALAMAN RIWAYAT TRANSAKSI
  function renderHistoryPage() {
    const typeNames = {
      incoming: 'Barang Masuk',
      outgoing: 'Barang Keluar',
      return: 'Retur',
    }

    return (
      <section className="table-section transaction-history-page">
        <div className="section-heading transaction-history-heading">
          <div>
            <h2>Riwayat Transaksi</h2>
            <p>Daftar aktivitas transaksi stok barang.</p>
          </div>
          <span className="data-count transaction-history-count">{transactions.length} transaksi</span>
        </div>

        {loading ? (
          <p className="loading-text">Memuat riwayat transaksi...</p>
        ) : transactions.length === 0 ? (
          <p className="loading-text">Belum ada transaksi.</p>
        ) : (
          <div className="table-wrapper transaction-history-wrapper">
            <table className="transaction-history-table">
              <thead>
                <tr>
                  <th>Kode Transaksi</th>
                  <th>Tanggal</th>
                  <th>Dibuat Oleh</th>
                  <th>Jenis</th>
                  <th>Barang</th>
                  <th>Jumlah</th>
                  <th>Status</th>
                  <th>Catatan</th>
                  <th>Aksi</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((transaction) => {
                  const items = transaction.stock_transaction_items || []

                  return (
                    <tr key={transaction.id}>
                      <td className="item-code">
                        {transaction.transaction_code}
                      </td>
                      <td>{formatDate(transaction.transaction_date)}</td>
                      <td>
                        <div>{transaction.creator_profile?.full_name || 'Pengguna tidak diketahui'}</div>
                        {transaction.creator_profile?.role && (
                          <small>
                            {transaction.creator_profile.role === 'admin'
                              ? 'Admin'
                              : transaction.creator_profile.role === 'staff'
                                ? 'Staff'
                                : 'Viewer'}
                          </small>
                        )}
                      </td>
                      <td className={`transaction-type-cell ${transaction.transaction_type}`}>
                        {typeNames[transaction.transaction_type] ||
                          transaction.transaction_type}
                      </td>
                      <td>
                        {items.map((item) => (
                          <div key={item.id}>
                            {item.products?.item_code || '-'} - {item.products?.name || 'Barang'}
                          </div>
                        ))}
                      </td>
                      <td>
                        {items.map((item) => (
                          <div key={item.id}>
                            {formatNumber(item.quantity)}
                          </div>
                        ))}
                      </td>
                      <td>
                        <span
                          className={`status-badge transaction-history-status transaction-history-status-${transaction.status} ${
                            transaction.status === 'posted'
                              ? 'available'
                              : transaction.status === 'cancelled'
                                ? 'empty'
                                : 'low'
                          }`}
                        >
                          {transaction.status}
                        </span>
                      </td>
                      <td>{transaction.notes || '-'}</td>
                      <td>
                        <div className="history-actions">
                          <button
                            type="button"
                            className="secondary-button history-action-button"
                            onClick={() => openTransactionDetail(transaction)}
                          >
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  function renderActivityHistoryPage() {
    const activityNames = {
      product_created: 'Menambahkan barang',
      product_updated: 'Mengubah data barang',
      product_deactivated: 'Mengubah status barang',
      product_deleted: 'Menghapus barang',
      transaction_created: 'Membuat transaksi',
      transaction_posted: 'Memposting transaksi',
      transaction_cancelled: 'Membatalkan transaksi',
      rental_created: 'Membuat event',
      rental_updated: 'Mengubah data event',
      rental_status_changed: 'Mengubah status event',
      rental_item_added: 'Menambahkan barang ke event',
      rental_item_updated: 'Mengubah jumlah barang event',
      rental_item_deleted: 'Menghapus barang dari event',
      rental_return_created: 'Mencatat pengembalian barang',
      rental_return_updated: 'Mengubah data pengembalian',
    }

    const formatDateTime = (value) => {
      if (!value) return '-'
      return new Date(value).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    }

    const filteredActivityLogs = activityLogs.filter((item) => {
      const keyword = activitySearch.trim().toLowerCase()
      const searchableText = [
        item.actor?.full_name,
        item.actor?.role,
        activityNames[item.event_name] || item.event_name,
        item.description,
        item.entity_type,
        item.entity_id,
      ].join(' ').toLowerCase()
      const logDate = item.created_at ? item.created_at.slice(0, 10) : ''
      const matchesSearch = !keyword || searchableText.includes(keyword)
      const matchesType = activityTypeFilter === 'all' ||
        (activityTypeFilter === 'product' && item.entity_type === 'product') ||
        (activityTypeFilter === 'transaction' && item.entity_type === 'stock_transaction') ||
        (activityTypeFilter === 'event' && ['rental_event', 'rental_event_item', 'rental_item_return'].includes(item.entity_type))
      const matchesStartDate = !activityStartDate || (logDate && logDate >= activityStartDate)
      const matchesEndDate = !activityEndDate || (logDate && logDate <= activityEndDate)
      return matchesSearch && matchesType && matchesStartDate && matchesEndDate
    })
    const activityPageSize = 6
    const totalActivityPages = Math.ceil(
      filteredActivityLogs.length / activityPageSize
    )
    const currentActivityPage = Math.min(
      activityPage,
      Math.max(totalActivityPages, 1)
    )
    const activityStartIndex = (currentActivityPage - 1) * activityPageSize
    const paginatedActivityLogs = filteredActivityLogs.slice(
      activityStartIndex,
      activityStartIndex + activityPageSize
    )
    const activityPageNumbers = Array.from(new Set([
      1,
      currentActivityPage - 1,
      currentActivityPage,
      currentActivityPage + 1,
      totalActivityPages,
    ].filter((page) => page >= 1 && page <= totalActivityPages))).sort((a, b) => a - b)

    function resetActivityFilters() {
      setActivitySearch('')
      setActivityTypeFilter('all')
      setActivityStartDate('')
      setActivityEndDate('')
      setActivityPage(1)
    }

    return (
      <section className="activity-history-page">
        <div className="activity-results-summary">
          <span>
            {filteredActivityLogs.length} dari {activityLogs.length} aktivitas
          </span>
        </div>

        <section className="activity-filter-panel">
          <h2>Riwayat Aktivitas</h2>
          <div className="activity-filter-grid">
            <label>
              Cari aktivitas / pengguna
              <input
                type="search"
                value={activitySearch}
                onChange={(event) => {
                  setActivitySearch(event.target.value)
                  setActivityPage(1)
                }}
                placeholder="Nama pengguna atau aktivitas..."
              />
            </label>
            <label>
              Jenis aktivitas
              <select
                value={activityTypeFilter}
                onChange={(event) => {
                  setActivityTypeFilter(event.target.value)
                  setActivityPage(1)
                }}
              >
                <option value="all">Semua aktivitas</option>
                <option value="product">Barang</option>
                <option value="transaction">Transaksi stok</option>
                <option value="event">Event &amp; pengembalian</option>
              </select>
            </label>
            <label>
              Dari tanggal
              <input
                type="date"
                value={activityStartDate}
                max={activityEndDate || undefined}
                onChange={(event) => {
                  setActivityStartDate(event.target.value)
                  setActivityPage(1)
                }}
              />
            </label>
            <label>
              Sampai tanggal
              <input
                type="date"
                value={activityEndDate}
                min={activityStartDate || undefined}
                onChange={(event) => {
                  setActivityEndDate(event.target.value)
                  setActivityPage(1)
                }}
              />
            </label>
            <button
              type="button"
              className="activity-reset-button"
              onClick={resetActivityFilters}
            >
              ↻ <span>Reset Filter</span>
            </button>
          </div>
        </section>

        {activityLogsLoading ? (
          <p className="loading-text">Memuat riwayat aktivitas...</p>
        ) : activityLogsError ? (
          <div className="event-history-error" role="alert">
            <p>{activityLogsError}</p>
            <button type="button" className="secondary-button" onClick={fetchActivityLogs}>
              Coba lagi
            </button>
          </div>
        ) : activityLogs.length === 0 ? (
          <p className="loading-text">Belum ada aktivitas Admin atau Staff yang tercatat.</p>
        ) : filteredActivityLogs.length === 0 ? (
          <p className="loading-text">Tidak ada aktivitas yang sesuai dengan filter.</p>
        ) : (
          <section className="activity-table-card">
            <div className="table-wrapper">
              <table className="activity-log-table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Pengguna</th>
                    <th>Aktivitas</th>
                    <th>Keterangan</th>
                    <th>Jenis Data</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedActivityLogs.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDateTime(item.created_at)}</td>
                      <td>
                        <div className="activity-user-name">
                          {item.actor?.full_name || 'Pengguna tidak diketahui'}
                        </div>
                        <small className="activity-user-role">
                          {item.actor?.role === 'admin' ? 'Admin' : 'Staff'}
                        </small>
                      </td>
                      <td>
                        <span className="activity-event-icon" aria-hidden="true">▤</span>
                        {activityNames[item.event_name] || item.event_name}
                      </td>
                      <td>
                        {item.event_name === 'transaction_posted'
                          ? (item.description || '').replace('berhasil diproses', 'berhasil diposting') || '-'
                          : item.description || '-'}
                      </td>
                      <td>
                        <span className={`activity-entity-badge ${item.entity_type || 'other'}`}>
                          {item.entity_type || '-'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="activity-pagination">
              <span>
                Menampilkan {activityStartIndex + 1}–{Math.min(
                  activityStartIndex + activityPageSize,
                  filteredActivityLogs.length
                )} dari {filteredActivityLogs.length} aktivitas
              </span>
              <div className="activity-pagination-controls">
                <button
                  type="button"
                  disabled={currentActivityPage <= 1}
                  onClick={() => setActivityPage(currentActivityPage - 1)}
                >
                  Previous
                </button>
                {activityPageNumbers.flatMap((page, index) => {
                  const previousPage = activityPageNumbers[index - 1]
                  const gap = previousPage && page - previousPage > 1
                  return [
                    gap ? (
                      <span className="activity-pagination-ellipsis" key={`ellipsis-${page}`}>
                        …
                      </span>
                    ) : null,
                    <button
                      type="button"
                      key={page}
                      className={page === currentActivityPage ? 'active' : ''}
                      aria-current={page === currentActivityPage ? 'page' : undefined}
                      onClick={() => setActivityPage(page)}
                    >
                      {page}
                    </button>,
                  ]
                })}
                <button
                  type="button"
                  disabled={currentActivityPage >= totalActivityPages}
                  onClick={() => setActivityPage(currentActivityPage + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        )}
      </section>
    )
  }

  function renderEventHistoryPage() {
    const monthStart = rentalEventMonth ? `${rentalEventMonth}-01` : ''
    const monthEnd = rentalEventMonth ? `${rentalEventMonth}-31` : ''
    // Event yang dibatalkan tetap ditampilkan sebagai riwayat dengan status Cancelled.
    // Status cancelled tidak boleh menjadi alasan untuk menyembunyikan event.
    const monthRentalEvents = rentalEvents.filter((item) => {
      if (!rentalEventMonth) return true
      const eventStart = item.start_date || ''
      const eventEnd = item.end_date || eventStart
      return eventStart <= monthEnd && eventEnd >= monthStart
    })
    const keyword = rentalEventSearch.trim().toLowerCase()
    const filteredRentalEvents = monthRentalEvents.filter((item) => {
      if (!keyword) return true
      const itemSearchableText = (item.rental_event_items || [])
        .flatMap((rentalItem) => [
          rentalItem.products?.item_code,
          rentalItem.products?.name,
        ])
        .join(' ')
      return [
        item.event_name,
        item.client_name,
        item.event_location,
        itemSearchableText,
      ].join(' ').toLowerCase().includes(keyword)
    })
    const activeRentalEvents = monthRentalEvents.filter(
      (item) => item.status === 'ongoing'
    )
    const outgoingQuantity = monthRentalEvents.reduce(
      (total, event) => total + (event.rental_event_items || []).reduce(
        (eventTotal, item) => eventTotal + Number(item.quantity_out || 0),
        0
      ),
      0
    )
    const returnedQuantity = monthRentalEvents.reduce(
      (total, event) => total + (event.rental_event_items || []).reduce(
        (eventTotal, item) => eventTotal + (item.rental_item_returns || []).reduce(
          (returnTotal, itemReturn) => returnTotal +
            Number(itemReturn.quantity_good || 0) +
            Number(itemReturn.quantity_damaged || 0) +
            Number(itemReturn.quantity_lost || 0),
          0
        ),
        0
      ),
      0
    )
    const returnedPercent = outgoingQuantity > 0
      ? Math.min(100, Math.round((returnedQuantity / outgoingQuantity) * 100))
      : null

    function exportRentalEvents() {
      const csvCell = (value) => {
        const text = String(value ?? '')
        const safeText = /^[=+\-@]/.test(text) ? `'${text}` : text
        return `"${safeText.replace(/"/g, '""')}"`
      }
      const headers = [
        'Nama Event',
        'Klien',
        'Lokasi',
        'Tanggal Mulai',
        'Tanggal Selesai',
        'Rencana Pengembalian',
        'Status',
        'Jumlah Dicadangkan',
        'Jumlah Keluar',
        'Jumlah Dikembalikan',
      ]
      const rows = filteredRentalEvents.map((event) => {
        const items = event.rental_event_items || []
        const reserved = items.reduce(
          (sum, item) => sum + Number(item.quantity_reserved || 0),
          0
        )
        const outgoing = items.reduce(
          (sum, item) => sum + Number(item.quantity_out || 0),
          0
        )
        const returned = items.reduce(
          (sum, item) => sum + (item.rental_item_returns || []).reduce(
            (returnSum, itemReturn) => returnSum +
              Number(itemReturn.quantity_good || 0) +
              Number(itemReturn.quantity_damaged || 0) +
              Number(itemReturn.quantity_lost || 0),
            0
          ),
          0
        )
        return [
          event.event_name,
          event.client_name,
          event.event_location,
          event.start_date,
          event.end_date,
          event.planned_return_date,
          rentalEventStatuses[event.status] || event.status,
          reserved,
          outgoing,
          returned,
        ]
      })
      const csv = [headers, ...rows]
        .map((row) => row.map(csvCell).join(','))
        .join('\r\n')
      const blob = new Blob([`\uFEFF${csv}`], {
        type: 'text/csv;charset=utf-8',
      })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `riwayat-event-${rentalEventMonth || 'semua'}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    }

    return (
      <div className="event-dashboard">
        <div className="event-dashboard-toolbar">
          <label className="event-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={rentalEventSearch}
              onChange={(event) => setRentalEventSearch(event.target.value)}
              placeholder="Cari event atau barang..."
            />
          </label>
          <div className="event-toolbar-actions">
            <label className="event-date-button">
              <span aria-hidden="true">▣</span>
              <input
                type="month"
                value={rentalEventMonth}
                onChange={(event) => setRentalEventMonth(event.target.value)}
                aria-label="Filter bulan event"
              />
            </label>
            {canCreateTransactions && (
              <button
                type="button"
                className="event-add-button"
                onClick={openRentalCreateDialog}
              >
                + Event Baru
              </button>
            )}
            <button
              type="button"
              className="event-export-button"
              onClick={exportRentalEvents}
              disabled={filteredRentalEvents.length === 0}
            >
              <span aria-hidden="true">⇩</span>
              Export Data
            </button>
          </div>
        </div>

        <section className="event-stat-grid" aria-label="Ringkasan event">
          <article className="event-stat-card">
            <span className="event-stat-icon total" aria-hidden="true">▣</span>
            <div className="event-stat-copy">
              <span>Total Event</span>
              <strong>{monthRentalEvents.length}</strong>
            </div>
          </article>
          <article className="event-stat-card">
            <span className="event-stat-icon outgoing" aria-hidden="true">↗</span>
            <div className="event-stat-copy">
              <span>Stok Keluar</span>
              <strong>{formatNumber(outgoingQuantity)} unit</strong>
            </div>
          </article>
          <article className="event-stat-card">
            <span className="event-stat-icon rented" aria-hidden="true">◷</span>
            <div className="event-stat-copy">
              <span>Dalam Rental</span>
              <strong>{activeRentalEvents.length} Event</strong>
            </div>
          </article>
          <article className="event-stat-card">
            <span className="event-stat-icon returned" aria-hidden="true">✓</span>
            <div className="event-stat-copy">
              <span>Pengembalian</span>
              <strong>{returnedPercent == null ? '—' : `${returnedPercent}%`}</strong>
            </div>
          </article>
        </section>

        <section className="table-section event-history-section">
          <div className="event-section-heading">
            <h2>Daftar Event</h2>
            <span className="event-count-badge">{monthRentalEvents.length} Event</span>
          </div>

          {rentalEventsLoading ? (
            <div className="event-history-state" role="status">
              <span className="event-loading-indicator" aria-hidden="true" />
              <p>Memuat daftar event...</p>
            </div>
          ) : rentalEventsError ? (
            <div className="event-history-error" role="alert">
              <p>{rentalEventsError}</p>
              <button type="button" className="secondary-button" onClick={fetchRentalEvents}>
                Coba lagi
              </button>
            </div>
          ) : monthRentalEvents.length === 0 ? (
            <div className="event-history-state">
              <span className="event-empty-icon" aria-hidden="true">◷</span>
              <h3>Belum ada event di bulan ini</h3>
              <p>Pilih bulan lain atau buat event baru.</p>
            </div>
          ) : filteredRentalEvents.length === 0 ? (
            <div className="event-history-state">
              <h3>Event tidak ditemukan</h3>
              <p>Coba ubah kata pencarian.</p>
            </div>
          ) : (
            <div className="table-wrapper event-rental-table">
              <table className="rental-event-table">
                <thead>
                  <tr>
                    <th>Rental</th>
                    <th>Status</th>
                    <th>Jumlah</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRentalEvents.map((rentalEvent) => {
                    const eventItems = rentalEvent.rental_event_items || []
                    const outgoing = eventItems.reduce(
                      (sum, item) => sum + Number(item.quantity_out || 0),
                      0
                    )
                    const quantity = outgoing || eventItems.reduce(
                      (sum, item) => sum + Number(item.quantity_reserved || 0),
                      0
                    )
                    return (
                      <tr key={rentalEvent.id}>
                        <td>
                          <button
                            type="button"
                            className="rental-name-button"
                            onClick={() => openRentalManageDialog(rentalEvent)}
                          >
                            {rentalEvent.event_name}
                          </button>
                          <small className="rental-event-meta">
                            {rentalEvent.client_name} · {formatDate(rentalEvent.start_date)}
                          </small>
                        </td>
                        <td>
                          <span className={`status-badge rental-status-${rentalEvent.status}`}>
                            {rentalEventStatuses[rentalEvent.status] || rentalEvent.status}
                          </span>
                        </td>
                        <td className="rental-event-quantity">{formatNumber(quantity)} unit</td>
                        <td>
                          <div className="rental-row-actions">
                            <button
                              type="button"
                              className="secondary-button rental-row-action"
                              onClick={() => openRentalManageDialog(rentalEvent)}
                            >
                              Detail
                            </button>
                            {canCreateTransactions && rentalEvent.status === 'pending' && (
                              <button
                                type="button"
                                className="secondary-button rental-row-action"
                                onClick={() => openRentalEditDialog(rentalEvent)}
                              >
                                Edit
                              </button>
                            )}
                            {canCreateTransactions && ['confirmed', 'ongoing'].includes(rentalEvent.status) && (
                              <>
                                <button
                                  type="button"
                                  className="secondary-button rental-row-action"
                                  onClick={() => openRentalManageDialog(rentalEvent, 'outgoing')}
                                >
                                  Barang Keluar
                                </button>
                                <button
                                  type="button"
                                  className="secondary-button rental-row-action"
                                  onClick={() => openRentalManageDialog(rentalEvent, 'return')}
                                >
                                  Pengembalian
                                </button>
                              </>
                            )}
                            {canCreateTransactions && ['pending', 'confirmed', 'ongoing'].includes(rentalEvent.status) && (
                              <button
                                type="button"
                                className="danger-button rental-row-action"
                                onClick={() => handleCancelRentalEvent(rentalEvent)}
                                disabled={saving}
                              >
                                Batalkan Event
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    )
  }

  // HALAMAN LAPORAN
  function handlePrintReport() {
    setReportPrintDate(formatDate(new Date()))
    window.requestAnimationFrame(() => window.print())
  }

  function renderReportPage() {
    const incomingCount = transactions.filter(
      (item) =>
        item.transaction_type === 'incoming' && item.status === 'posted'
    ).length

    const outgoingCount = transactions.filter(
      (item) =>
        item.transaction_type === 'outgoing' && item.status === 'posted'
    ).length

    const returnCount = transactions.filter(
      (item) =>
        item.transaction_type === 'return' && item.status === 'posted'
    ).length

    // Transaksi dibatalkan tetap masuk total riwayat, tetapi tidak dihitung
    // sebagai barang masuk, barang keluar, atau retur yang berhasil diposting.
    const cancelledCount = transactions.filter(
      (item) => item.status === 'cancelled'
    ).length

    const postedCount = transactions.filter(
      (item) => item.status === 'posted'
    ).length

    return (
      <section className="table-section report-page">
        <div className="report-print-header">
          <img
            src="/apg-logo.jpeg"
            alt="Logo PT. Anugrah Persada Gemilang"
            className="report-print-logo"
          />
          <div className="report-print-company">
            <h1>PT. ANUGRAH PERSADA GEMILANG</h1>
            <p>Your Choice Our Promise &amp; Realize</p>
          </div>
        </div>

        <div className="report-print-title">
          <h2>LAPORAN PERSEDIAAN BARANG</h2>
          <p>Tanggal cetak: {reportPrintDate}</p>
        </div>

        <section className="report-overview-card">
          <div className="section-heading report-overview-heading">
            <div>
              <h2>Laporan Stok</h2>
              <p>Ringkasan kondisi persediaan dan aktivitas transaksi.</p>
            </div>
            <button
              className="report-print-button"
              type="button"
              onClick={handlePrintReport}
            >
              Cetak Laporan
            </button>
          </div>

          <section className="stats-grid report-stats-grid">
            <div className="stat-card report-stat-card report-stat-items">
              <div className="stat-icon purple">▦</div>
              <div>
                <p>Total Jenis Barang Aktif</p>
                <h2>{totalProducts}</h2>
                <span>Barang aktif</span>
              </div>
            </div>

            <div className="stat-card report-stat-card report-stat-stock">
              <div className="stat-icon blue">▣</div>
              <div>
                <p>Total Stok</p>
                <h2>{formatNumber(totalStock)}</h2>
                <span>Akumulasi stok</span>
              </div>
            </div>

            <div className="stat-card report-stat-card report-stat-outgoing">
              <div className="stat-icon red">↗</div>
              <div>
                <p>Barang Keluar</p>
                <h2>{outgoingCount}</h2>
                <span>Transaksi diposting</span>
              </div>
            </div>
          </section>

          <div className="report-summary">
            <h3><span aria-hidden="true">▤</span> Ringkasan Transaksi</h3>
            <p className="report-summary-incoming">Barang masuk: <strong>{incomingCount} transaksi</strong></p>
            <p className="report-summary-outgoing">Barang keluar: <strong>{outgoingCount} transaksi</strong></p>
            <p className="report-summary-return">Retur: <strong>{returnCount} transaksi</strong></p>
            <p className="report-summary-posted">Transaksi berhasil diposting: <strong>{postedCount} transaksi</strong></p>
            <p className="report-summary-cancelled">Transaksi dibatalkan: <strong>{cancelledCount} transaksi</strong></p>
            <p className="report-summary-total">Total seluruh transaksi: <strong>{transactions.length} transaksi</strong></p>
          </div>
        </section>

        <section className="report-inventory-card">
          <div className="section-heading">
            <h2>Rekap Persediaan Barang</h2>
          </div>
          {renderProductTable(products)}
        </section>

        <div className="report-print-footer">
          <span>APG StockTrack · PT. Anugrah Persada Gemilang</span>
          <span>Dokumen laporan persediaan</span>
        </div>
      </section>
    )
  }

  // POPUP DETAIL, TAMBAH, DAN EDIT BARANG
  function renderModal() {
    if (!modalType) return null

    return (
      <div
        className="modal-overlay"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) closeModal()
        }}
      >
        <div className="product-modal">
          <div className="modal-header">
            <div>
              <h2>
                {modalType === 'add'
                  ? 'Tambah Barang'
                  : modalType === 'edit'
                    ? 'Edit Barang'
                    : 'Detail Barang'}
              </h2>
              <p>
                {modalType === 'add'
                  ? 'Masukkan informasi barang baru.'
                  : modalType === 'edit'
                    ? 'Perbarui informasi barang.'
                    : 'Informasi lengkap barang yang dipilih.'}
              </p>
            </div>

            <button
              type="button"
              className="modal-close"
              onClick={closeModal}
              aria-label="Tutup popup"
              disabled={saving}
            >
              ×
            </button>
          </div>

          {/* PERBAIKAN: PESAN ERROR DITAMPILKAN DI DALAM POPUP DETAIL */}
          {modalType === 'detail' && error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          {modalType === 'detail' && selectedProduct && (
            <>
              <div className="modal-status">
                {renderStatus(selectedProduct)}
              </div>

              <h3 className="detail-product-name">
                {selectedProduct.name}
              </h3>
              <p className="detail-product-code">
                {selectedProduct.item_code}
              </p>

              <div className="detail-stock-grid">
                <div className="detail-stock-card">
                  <span>Stok Saat Ini</span>
                  <strong>
                    {formatNumber(selectedProduct.current_stock)}
                  </strong>
                </div>

                <div className="detail-stock-card">
                  <span>Stok Minimum</span>
                  <strong>
                    {selectedProduct.minimum_stock == null
                      ? '-'
                      : formatNumber(selectedProduct.minimum_stock)}
                  </strong>
                </div>
              </div>

              <div className="detail-info">
                <div>
                  <span>Satuan</span>
                  <strong>{selectedProduct.unit || '-'}</strong>
                </div>

                <div>
                  <span>Status Barang</span>
                  <strong>
                    {selectedProduct.is_active === false
                      ? 'Tidak Aktif'
                      : 'Aktif'}
                  </strong>
                </div>
              </div>

              <div className="modal-actions">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => openEditModal(selectedProduct)}
                      disabled={
                        saving || selectedProduct.is_active === false
                      }
                    >
                      Edit Barang
                    </button>

                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleToggleProductActive}
                      disabled={saving}
                    >
                      {saving
                        ? 'Memproses...'
                        : selectedProduct.is_active === false
                          ? 'Aktifkan Kembali'
                          : 'Nonaktifkan Barang'}
                    </button>

                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleDeleteProduct}
                      disabled={saving}
                      style={{
                        color: '#dc2626',
                        borderColor: '#fecaca',
                      }}
                    >
                      {saving ? 'Memproses...' : 'Hapus Barang'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Tutup
                </button>
              </div>
            </>
          )}

          {isAdmin && (modalType === 'add' || modalType === 'edit') && (
            <form className="product-form" onSubmit={handleSaveProduct}>
              <label>
                Kode Barang
                <input
                  type="text"
                  name="item_code"
                  value={formProduct.item_code}
                  onChange={updateProductForm}
                  placeholder="Contoh: BRG-062"
                  required
                />
              </label>

              <label>
                Nama Barang
                <input
                  type="text"
                  name="name"
                  value={formProduct.name}
                  onChange={updateProductForm}
                  placeholder="Masukkan nama barang"
                  required
                />
              </label>

              <label>
                Satuan
                <input
                  type="text"
                  name="unit"
                  value={formProduct.unit}
                  onChange={updateProductForm}
                  placeholder="Contoh: pcs, unit, box"
                  required
                />
              </label>

              <label>
                Stok Minimum
                <input
                  type="number"
                  name="minimum_stock"
                  min="0"
                  step="0.01"
                  value={formProduct.minimum_stock}
                  onChange={updateProductForm}
                  placeholder="Masukkan stok minimum"
                />
              </label>

              {modalType === 'add' && (
                <p className="form-note">
                  Barang baru akan memiliki stok awal 0. Catat penambahan stok
                  melalui Data Barang &gt; Transaksi Stok.
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? 'Menyimpan...'
                    : modalType === 'add'
                      ? 'Simpan Barang'
                      : 'Simpan Perubahan'}
                </button>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    )
  }

  function renderRentalDialog() {
    if (!rentalDialog) return null

    const isCreating = rentalDialog.type === 'create'
    const isEditing = rentalDialog.type === 'edit'
    const rentalEvent = rentalDialog.event
    const rentalItems = rentalEvent?.rental_event_items || []
    const editableStatus =
      rentalEvent && ['confirmed', 'ongoing'].includes(rentalEvent.status)

    return (
      <div
        className="modal-overlay"
        role="presentation"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeRentalDialog()
        }}
      >
        <section
          className="product-modal rental-event-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rental-event-dialog-title"
        >
          <div className="modal-header">
            <div>
              <h2 id="rental-event-dialog-title">
                {isCreating ? 'Tambah Event' : isEditing ? 'Edit Informasi Event' : rentalEvent.event_name}
              </h2>
              <p>
                {isCreating
                  ? 'Isi data event, klien, dan perlengkapan yang disewa.'
                  : isEditing
                    ? 'Perubahan informasi hanya tersedia selama event berstatus Pending.'
                    : `${rentalEvent.client_name} · ${rentalEventStatuses[rentalEvent.status] || rentalEvent.status}`}
              </p>
            </div>
            <button
              type="button"
              className="modal-close"
              onClick={closeRentalDialog}
              aria-label="Tutup dialog event"
              disabled={saving}
            >
              ×
            </button>
          </div>

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          {(isCreating || isEditing) ? (
            <form className="rental-form" onSubmit={isCreating ? handleCreateRentalEvent : handleUpdateRentalEvent}>
              <div className="rental-form-grid">
                <label>
                  Nama Event
                  <input
                    name="event_name"
                    value={rentalEventForm.event_name}
                    onChange={updateRentalEventForm}
                    required
                  />
                </label>
                <label>
                  Nama Klien
                  <input
                    name="client_name"
                    value={rentalEventForm.client_name}
                    onChange={updateRentalEventForm}
                    required
                  />
                </label>
                <label>
                  Tanggal Mulai
                  <input
                    type="date"
                    name="start_date"
                    value={rentalEventForm.start_date}
                    onChange={updateRentalEventForm}
                    required
                  />
                </label>
                <label>
                  Tanggal Selesai
                  <input
                    type="date"
                    name="end_date"
                    min={rentalEventForm.start_date}
                    value={rentalEventForm.end_date}
                    onChange={updateRentalEventForm}
                    required
                  />
                </label>
                <label>
                  Rencana Pengembalian
                  <input
                    type="date"
                    name="planned_return_date"
                    min={rentalEventForm.end_date || rentalEventForm.start_date}
                    value={rentalEventForm.planned_return_date}
                    onChange={updateRentalEventForm}
                    required
                  />
                </label>
                <label>
                  Lokasi Event
                  <input
                    name="event_location"
                    value={rentalEventForm.event_location}
                    onChange={updateRentalEventForm}
                    placeholder="Opsional"
                  />
                </label>
              </div>

              {isCreating && <>
              <div className="rental-items-heading">
                <div>
                  <h3>Perlengkapan</h3>
                  <p>Pilih barang berbeda untuk setiap baris.</p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={addRentalEventItem}
                >
                  + Tambah Barang
                </button>
              </div>
              <div className="rental-item-list">
                {rentalEventForm.items.map((item, index) => {
                  const selectedByOtherRows = rentalEventForm.items
                    .filter((_, itemIndex) => itemIndex !== index)
                    .map((rentalItem) => rentalItem.product_id)
                  const availableProducts = activeProducts.filter(
                    (product) =>
                      !selectedByOtherRows.includes(String(product.id)) ||
                      String(product.id) === item.product_id
                  )

                  return (
                    <div className="rental-item-entry" key={`rental-item-${index}`}>
                      <label>
                        Perlengkapan
                        <select
                          value={item.product_id}
                          onChange={(event) =>
                            updateRentalEventItem(index, 'product_id', event.target.value)
                          }
                          required
                        >
                          <option value="">-- Pilih barang --</option>
                          {availableProducts.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.item_code} - {product.name} (Stok: {formatNumber(product.current_stock)} {product.unit || ''})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Jumlah Disewa
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity_reserved}
                          onChange={(event) =>
                            updateRentalEventItem(index, 'quantity_reserved', event.target.value)
                          }
                          required
                        />
                      </label>
                      {rentalEventForm.items.length > 1 && (
                        <button
                          type="button"
                          className="danger-button rental-remove-item"
                          onClick={() => removeRentalEventItem(index)}
                          aria-label={`Hapus perlengkapan nomor ${index + 1}`}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
              </>}

              <label>
                Catatan
                <textarea
                  name="notes"
                  rows="3"
                  value={rentalEventForm.notes}
                  onChange={updateRentalEventForm}
                  placeholder="Catatan tambahan (opsional)"
                />
              </label>

              <p className="form-note">
                {isCreating
                  ? 'Event akan dibuat dengan status Pending. Ketersediaan stok dan bentrok reservasi diperiksa saat reservasi dikonfirmasi.'
                  : 'Perlengkapan event tidak diubah dari formulir ini agar pencadangan dan perhitungan stok tetap aman.'}
              </p>
              <div className="modal-actions">
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? 'Menyimpan...' : isCreating ? 'Simpan Event' : 'Simpan Perubahan'}
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeRentalDialog}
                  disabled={saving}
                >
                  Batal
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="rental-event-details">
                <div>
                  <span>Nama Klien</span>
                  <strong>{rentalEvent.client_name}</strong>
                </div>
                <div>
                  <span>Tanggal Event</span>
                  <strong>
                    {formatDate(rentalEvent.start_date)} – {formatDate(rentalEvent.end_date)}
                  </strong>
                </div>
                <div>
                  <span>Lokasi</span>
                  <strong>{rentalEvent.event_location || '-'}</strong>
                </div>
                <div>
                  <span>Rencana Pengembalian</span>
                  <strong>{formatDate(rentalEvent.planned_return_date)}</strong>
                </div>
                {rentalEvent.notes && (
                  <div>
                    <span>Catatan</span>
                    <strong>{rentalEvent.notes}</strong>
                  </div>
                )}
              </div>

              <h3 className="transaction-items-heading">Perlengkapan Event</h3>
              <div className="table-wrapper transaction-detail-table">
                <table>
                  <thead>
                    <tr>
                      <th>Barang</th>
                      <th>Disewa</th>
                      <th>Keluar</th>
                      <th>Belum Dipertanggungjawabkan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rentalItems.map((item) => {
                      const returnedQuantity = (item.rental_item_returns || []).reduce(
                        (total, returnedItem) =>
                          total +
                          Number(returnedItem.quantity_good || 0) +
                          Number(returnedItem.quantity_damaged || 0) +
                          Number(returnedItem.quantity_lost || 0),
                        0
                      )
                      const remainingToReturn =
                        Number(item.quantity_out || 0) - returnedQuantity

                      return (
                        <tr key={item.id}>
                          <td>
                            {item.products?.item_code || '-'} - {item.products?.name || 'Barang'}
                          </td>
                          <td>{formatNumber(item.quantity_reserved)} {item.products?.unit || ''}</td>
                          <td>{formatNumber(item.quantity_out)} {item.products?.unit || ''}</td>
                          <td>
                            {rentalEvent.status === 'cancelled'
                              ? 'Tidak berlaku'
                              : `${formatNumber(Math.max(0, remainingToReturn))} ${item.products?.unit || ''}`}
                          </td>
                        </tr>
                      )
                    })}
                    {rentalItems.length === 0 && (
                      <tr><td colSpan="4">Belum ada perlengkapan pada event ini.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {canCreateTransactions && rentalEvent.status === 'pending' && (
                <div className="rental-workflow-actions">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => handleConfirmRentalEvent(rentalEvent)}
                    disabled={saving}
                  >
                    {saving ? 'Memproses...' : 'Konfirmasi Reservasi'}
                  </button>
                </div>
              )}

              {canCreateTransactions && editableStatus && rentalAction === 'outgoing' && (
                <form className="rental-action-form" onSubmit={handleProcessRentalOutgoing}>
                  <h3>Jumlah Aktual Barang Keluar</h3>
                  {rentalItems.map((item) => {
                    const remaining =
                      Number(item.quantity_reserved) - Number(item.quantity_out || 0)
                    if (remaining <= 0) return null
                    return (
                      <label key={item.id}>
                        {item.products?.name || item.products?.item_code || 'Barang'}
                        <span className="rental-quantity-hint">
                          Sisa reservasi: {formatNumber(remaining)} {item.products?.unit || ''}
                        </span>
                        <input
                          type="number"
                          min="0"
                          max={remaining}
                          step="0.01"
                          value={rentalOutgoingQuantities[item.id] ?? ''}
                          onChange={(event) =>
                            setRentalOutgoingQuantities((previous) => ({
                              ...previous,
                              [item.id]: event.target.value,
                            }))
                          }
                          placeholder="0 jika tidak keluar"
                        />
                      </label>
                    )
                  })}
                  <div className="modal-actions">
                    <button type="submit" className="primary-button" disabled={saving}>
                      {saving ? 'Menyimpan...' : 'Simpan Barang Keluar'}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setRentalAction('')}
                      disabled={saving}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              {canCreateTransactions && editableStatus && rentalAction === 'return' && (
                <form className="rental-action-form" onSubmit={handleProcessRentalReturn}>
                  <h3>Jumlah Barang Kembali</h3>
                  {rentalItems.map((item) => {
                    const alreadyReturned = (item.rental_item_returns || []).reduce(
                      (total, returnedItem) =>
                        total +
                        Number(returnedItem.quantity_good || 0) +
                        Number(returnedItem.quantity_damaged || 0) +
                        Number(returnedItem.quantity_lost || 0),
                      0
                    )
                    const remaining = Number(item.quantity_out || 0) - alreadyReturned
                    if (remaining <= 0) return null
                    const values = rentalReturnQuantities[item.id] || {}
                    return (
                      <div className="rental-return-item" key={item.id}>
                        <strong>{item.products?.name || item.products?.item_code || 'Barang'}</strong>
                        <span className="rental-quantity-hint">
                          Belum dipertanggungjawabkan: {formatNumber(remaining)} {item.products?.unit || ''}
                        </span>
                        <div className="rental-return-quantities">
                          {[
                            ['quantity_good', 'Baik'],
                            ['quantity_damaged', 'Rusak'],
                            ['quantity_lost', 'Hilang'],
                          ].map(([field, label]) => (
                            <label key={field}>
                              {label}
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={values[field] ?? ''}
                                onChange={(event) =>
                                  setRentalReturnQuantities((previous) => ({
                                    ...previous,
                                    [item.id]: {
                                      ...previous[item.id],
                                      [field]: event.target.value,
                                    },
                                  }))
                                }
                              />
                            </label>
                          ))}
                        </div>
                        <label>
                          Catatan pengembalian
                          <input
                            value={values.notes ?? ''}
                            onChange={(event) =>
                              setRentalReturnQuantities((previous) => ({
                                ...previous,
                                [item.id]: {
                                  ...previous[item.id],
                                  notes: event.target.value,
                                },
                              }))
                            }
                            placeholder="Opsional"
                          />
                        </label>
                        <small className="rental-quantity-hint">
                          Total jumlah baik, rusak, dan hilang tidak boleh melebihi {formatNumber(remaining)}.
                        </small>
                      </div>
                    )
                  })}
                  <p className="form-note">
                    Hanya barang dengan kondisi baik yang menambah stok. Event
                    selesai saat seluruh barang keluar sudah dipertanggungjawabkan.
                  </p>
                  <div className="modal-actions">
                    <button type="submit" className="primary-button" disabled={saving}>
                      {saving ? 'Menyimpan...' : 'Simpan Pengembalian'}
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setRentalAction('')}
                      disabled={saving}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeRentalDialog}
                  disabled={saving}
                >
                  Tutup
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    )
  }

  async function handleProfileNameSave(event) {
    event.preventDefault()
    setProfileNameError('')
    setProfileNameMessage('')

    const fullName = profileNameDraft.trim()
    if (!fullName) {
      setProfileNameError('Nama lengkap tidak boleh kosong.')
      return
    }
    if (fullName.length > 100) {
      setProfileNameError('Nama lengkap maksimal 100 karakter.')
      return
    }

    setProfileNameSaving(true)
    try {
      const { data, error: updateError } = await supabase.rpc(
        'update_my_profile',
        {
          p_full_name: fullName,
          p_avatar_url: profile?.avatar_url || null,
        }
      )

      if (updateError) throw updateError

      setProfile((previous) => ({ ...previous, ...data }))
      setProfileNameDraft(data.full_name || fullName)

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { full_name: fullName },
      })
      if (metadataError) {
        setProfileNameMessage('Nama profil tersimpan. Metadata akun belum tersinkron, tetapi profil tetap diperbarui.')
      } else {
        setProfileNameMessage('Nama lengkap berhasil diperbarui.')
      }
    } catch (err) {
      setProfileNameError(`Gagal memperbarui nama: ${err.message}`)
    } finally {
      setProfileNameSaving(false)
    }
  }

  async function handleAvatarUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setAvatarError('')
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setAvatarError('Gunakan file JPG, PNG, atau WebP.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('Ukuran foto maksimal 2 MB.')
      return
    }
    if (!user?.id) {
      setAvatarError('Sesi pengguna tidak ditemukan. Silakan login ulang.')
      return
    }

    setAvatarUploading(true)
    try {
      const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
      const filePath = `${user.id}/avatar-${Date.now()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from('profile-avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
          contentType: file.type,
        })
      if (uploadError) throw uploadError

      const { data: publicUrlData } = supabase.storage
        .from('profile-avatars')
        .getPublicUrl(filePath)

      const avatarUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`
      const { data, error: profileUpdateError } = await supabase.rpc(
        'update_my_profile',
        {
          p_full_name: profile?.full_name || null,
          p_avatar_url: avatarUrl,
        }
      )

      if (profileUpdateError) throw profileUpdateError
      setProfile((previous) => ({ ...previous, ...data }))
    } catch (err) {
      setAvatarError(`Gagal mengganti foto profil: ${err.message}`)
    } finally {
      setAvatarUploading(false)
    }
  }

  async function handleProfilePasswordChange(event) {
    event.preventDefault()
    setProfilePasswordError('')
    setProfilePasswordMessage('')

    if (profileNewPassword.length < 8) {
      setProfilePasswordError('Password baru minimal 8 karakter.')
      return
    }

    if (profileNewPassword !== profileConfirmPassword) {
      setProfilePasswordError('Konfirmasi password tidak cocok.')
      return
    }

    setProfilePasswordLoading(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: profileNewPassword,
      })
      if (updateError) throw updateError

      setProfileNewPassword('')
      setProfileConfirmPassword('')
      setProfilePasswordMessage('Password berhasil diperbarui.')
    } catch (err) {
      setProfilePasswordError(`Gagal memperbarui password: ${err.message}`)
    } finally {
      setProfilePasswordLoading(false)
    }
  }

  function renderProfilePage() {
    const displayName = profile?.full_name || user?.email || 'Pengguna'
    const displayRole =
      role === 'admin' ? 'Administrator' : role === 'staff' ? 'Staff' : 'Viewer'
    const createdAt = user?.created_at ? formatDate(user.created_at) : '-'
    const avatarStyle = {
      width: 88,
      height: 88,
      borderRadius: '50%',
      display: 'grid',
      placeItems: 'center',
      objectFit: 'cover',
      background: '#fff1f1',
      color: '#b4232f',
      fontSize: 30,
      fontWeight: 700,
      flexShrink: 0,
      border: '3px solid #ffffff',
      boxShadow: '0 2px 10px rgba(16,24,40,0.12)',
    }

    return (
      <section style={{ display: 'grid', gap: 20, maxWidth: 920 }}>
        <div className="page-section-header">
          <div>
            <h2>Profil Saya</h2>
            <p>Kelola informasi pribadi dan pengaturan keamanan akun APG StockTrack.</p>
          </div>
        </div>

        <section className="product-modal" style={{ padding: 24, display: 'grid', gap: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Foto profil" style={avatarStyle} />
            ) : (
              <div aria-label="Inisial foto profil" style={avatarStyle}>
                {String(displayName).trim().charAt(0).toUpperCase()}
              </div>
            )}
            <div style={{ display: 'grid', gap: 7 }}>
              <h2 style={{ margin: 0 }}>{displayName}</h2>
              <p style={{ margin: 0, color: '#667085' }}>{displayRole}</p>
              <label
                className="secondary-button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 'fit-content',
                  cursor: avatarUploading ? 'wait' : 'pointer',
                  opacity: avatarUploading ? 0.65 : 1,
                }}
              >
                {avatarUploading ? 'Mengunggah foto...' : 'Ganti Foto Profil'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  disabled={avatarUploading}
                  style={{
                    position: 'absolute',
                    width: 1,
                    height: 1,
                    padding: 0,
                    margin: -1,
                    overflow: 'hidden',
                    clip: 'rect(0, 0, 0, 0)',
                    whiteSpace: 'nowrap',
                    border: 0,
                  }}
                />
              </label>
              <small style={{ color: '#667085' }}>JPG, PNG, atau WebP · Maksimal 2 MB</small>
              {avatarError && <div className="error-message" role="alert">{avatarError}</div>}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div className="detail-info">
              <span>Email</span>
              <strong style={{ overflowWrap: 'anywhere' }}>{user?.email || '-'}</strong>
            </div>
            <div className="detail-info">
              <span>Role Akun</span>
              <strong>{displayRole}</strong>
            </div>
            <div className="detail-info">
              <span>Bergabung Sejak</span>
              <strong>{createdAt}</strong>
            </div>
          </div>

          <div style={{ borderTop: '1px solid #eaecf0', paddingTop: 20 }}>
            <h3 style={{ margin: '0 0 6px' }}>Informasi Pribadi</h3>
            <p style={{ margin: '0 0 16px', color: '#667085' }}>
              Nama lengkap dapat diubah kapan saja.
            </p>
            {profileNameError && <div className="error-message" role="alert">{profileNameError}</div>}
            {profileNameMessage && <div className="success-message" role="status">{profileNameMessage}</div>}
            <form onSubmit={handleProfileNameSave} style={{ display: 'grid', gap: 12, maxWidth: 520 }}>
              <label className="auth-field auth-field-compact">
                Nama Lengkap
                <input
                  type="text"
                  value={profileNameDraft}
                  onChange={(event) => setProfileNameDraft(event.target.value)}
                  placeholder="Masukkan nama lengkap"
                  maxLength={100}
                  autoComplete="name"
                  required
                />
              </label>
              <div>
                <button type="submit" className="primary-button" disabled={profileNameSaving}>
                  {profileNameSaving ? 'Menyimpan...' : 'Simpan Nama'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <section
          id="profile-security-section"
          className="product-modal"
          style={{ padding: 24, display: 'grid', gap: 16 }}
        >
          <div>
            <h2 style={{ margin: 0 }}>Keamanan Akun</h2>
            <p style={{ margin: '6px 0 0', color: '#667085' }}>
              Perbarui password untuk menjaga keamanan akun kamu.
            </p>
          </div>

          {profilePasswordError && (
            <div className="error-message" role="alert">{profilePasswordError}</div>
          )}
          {profilePasswordMessage && (
            <div className="success-message" role="status">{profilePasswordMessage}</div>
          )}

          <form
            onSubmit={handleProfilePasswordChange}
            style={{ display: 'grid', gap: 14, maxWidth: 520 }}
          >
            <label className="auth-field auth-field-compact">
              Password Baru
              <input
                type="password"
                value={profileNewPassword}
                onChange={(event) => setProfileNewPassword(event.target.value)}
                placeholder="Minimal 8 karakter"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <label className="auth-field auth-field-compact">
              Konfirmasi Password Baru
              <input
                type="password"
                value={profileConfirmPassword}
                onChange={(event) => setProfileConfirmPassword(event.target.value)}
                placeholder="Ulangi password baru"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <div>
              <button
                type="submit"
                className="primary-button"
                disabled={profilePasswordLoading}
              >
                {profilePasswordLoading ? 'Menyimpan...' : 'Perbarui Password'}
              </button>
            </div>
          </form>
        </section>
      </section>
    )
  }

  const pageRenderers = {
    Dashboard: renderDashboard,
    'Data Barang': renderProductPage,
    'Transaksi Stok': renderTransactionPage,
    'Riwayat Transaksi': renderHistoryPage,
    'Riwayat Event': renderEventHistoryPage,
    'Riwayat Aktivitas': renderActivityHistoryPage,
    Laporan: renderReportPage,
    'Persetujuan Akun': renderAccountApprovalPage,
    Profil: renderProfilePage,
  }
  const pageTitle =
    activePage === 'Riwayat Event' ? 'Daftar Event' : activePage

  if (authInitializing) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <img
            className="auth-brand-icon"
            src="/apg-logo.jpeg"
            alt="Logo PT. Anugrah Persada Gemilang"
          />
          <h1>APG StockTrack</h1>
          <p>Memeriksa sesi akun...</p>
          <div className="auth-loading">Mohon tunggu sebentar</div>
        </div>
      </div>
    )
  }

  if (isPasswordRecovery || profile?.must_change_password) {
    return (
      <div className="auth-screen auth-screen-split">
        <section className="auth-brand-panel" aria-label="APG StockTrack">
          <div className="auth-brand-copy">
            <img
              className="auth-brand-icon"
              src="/apg-logo.jpeg"
              alt="Logo PT. Anugrah Persada Gemilang"
            />
            <p className="auth-panel-label">ACCOUNT SECURITY</p>
            <h1>
              APG
              <br />
              StockTrack
            </h1>
            <p className="auth-brand-note">
              Buat password baru untuk mengamankan akun kamu.
            </p>
          </div>
          <div className="auth-box-scene" aria-hidden="true">
            <span className="auth-box auth-box-back" />
            <span className="auth-box auth-box-left" />
            <span className="auth-box auth-box-center" />
            <span className="auth-box auth-box-right" />
            <span className="auth-box-floor" />
          </div>
        </section>

        <div className="auth-form-panel">
          <form className="auth-card auth-login-card" onSubmit={handleUpdatePassword}>
            <div className="auth-login-brand">
              <h2>{profile?.must_change_password ? 'Buat Password' : 'Reset Password'}</h2>
              <p className="auth-description">
                {profile?.must_change_password
                  ? 'Buat password untuk akun APG StockTrack agar bisa login kembali kapan saja.'
                  : 'Masukkan password baru untuk akun APG StockTrack.'}
              </p>
            </div>

            {authError && (
              <div className="error-message auth-error" role="alert">
                {authError}
              </div>
            )}

            <div className="auth-field auth-field-compact">
              <label className="auth-field-label" htmlFor="new-password">
                Password Baru
              </label>
              <span className="auth-input-wrap">
                <input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Masukkan password baru"
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </span>
            </div>

            <div className="auth-field auth-field-compact">
              <label className="auth-field-label" htmlFor="confirm-new-password">
                Konfirmasi Password Baru
              </label>
              <span className="auth-input-wrap">
                <input
                  id="confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Ulangi password baru"
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
              </span>
            </div>

            <button
              className="auth-submit"
              type="submit"
              disabled={passwordResetLoading}
            >
              {passwordResetLoading ? 'Menyimpan...' : profile?.must_change_password ? 'Buat Password' : 'Simpan Password Baru'}
            </button>
            <p className="auth-footnote">
              Setelah password dibuat, kamu akan diminta login kembali menggunakan password tersebut.
            </p>
          </form>
        </div>
      </div>
    )
  }

  if (session && profileLoading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <img
            className="auth-brand-icon"
            src="/apg-logo.jpeg"
            alt="Logo PT. Anugrah Persada Gemilang"
          />
          <h1>APG StockTrack</h1>
          <p>Memuat profil dan hak akses akun...</p>
          <div className="auth-loading">Mohon tunggu sebentar</div>
        </div>
      </div>
    )
  }

  if (!session || !profile) {
    return (
      <div className="auth-screen auth-screen-split">
        <section className="auth-brand-panel" aria-label="APG StockTrack">
          <div className="auth-brand-copy">
            <img
              className="auth-brand-icon"
              src="/apg-logo.jpeg"
              alt="Logo PT. Anugrah Persada Gemilang"
            />
            <p className="auth-panel-label">INVENTORY MANAGEMENT</p>
            <h1>
              APG
              <br />
              StockTrack
            </h1>
            <p className="auth-brand-note">
              Kelola stok dengan lebih rapi, mudah, dan teratur.
            </p>
          </div>
          <div className="auth-box-scene" aria-hidden="true">
            <span className="auth-box auth-box-back" />
            <span className="auth-box auth-box-left" />
            <span className="auth-box auth-box-center" />
            <span className="auth-box auth-box-right" />
            <span className="auth-box-floor" />
          </div>
        </section>

        <div className="auth-form-panel">
          {authMode === 'otp' ? (
            <form className="auth-card auth-login-card" onSubmit={handleVerifyOtp}>
              <div className="auth-login-brand">
                <h2>Verifikasi Email</h2>
                <p className="auth-description">Masukkan kode OTP 8 digit yang dikirim ke {otpEmail}.</p>
              </div>
              {authError && <div className="error-message auth-error" role="alert">{authError}</div>}
              {authNotice && <div className="success-message" role="status">{authNotice}</div>}
              <div className="auth-field auth-field-compact">
                <label className="auth-field-label" htmlFor="signup-otp">Kode OTP</label>
                <span className="auth-input-wrap"><input id="signup-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otpCode} onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="8 digit kode OTP" required /></span>
              </div>
              <button className="auth-submit" type="submit" disabled={authSaving}>{authSaving ? 'Memverifikasi...' : 'Verifikasi Email'}</button>
              <button className="auth-text-button" type="button" onClick={handleResendOtp} disabled={authSaving}>Kirim ulang kode OTP</button>
              <button className="auth-text-button" type="button" onClick={() => { setAuthMode('login'); setAuthError(''); setAuthNotice('') }}>Kembali ke Login</button>
            </form>
          ) : authMode === 'register' ? (
            <form className="auth-card auth-login-card" onSubmit={handleRegister}>
              <div className="auth-login-brand"><h2>Buat Akun</h2><p className="auth-description">Daftar menggunakan email aktif. Verifikasi email diperlukan sebelum masuk.</p></div>
              {authError && <div className="error-message auth-error" role="alert">{authError}</div>}
              {authNotice && <div className="success-message" role="status">{authNotice}</div>}
              <div className="auth-field auth-field-compact"><label className="auth-field-label" htmlFor="register-name">Nama Lengkap</label><span className="auth-input-wrap"><input id="register-name" type="text" value={registerName} onChange={(event) => setRegisterName(event.target.value)} placeholder="Nama lengkap" autoComplete="name" required /></span></div>
              <div className="auth-field auth-field-compact"><label className="auth-field-label" htmlFor="register-email">Email</label><span className="auth-input-wrap"><input id="register-email" type="email" value={registerEmail} onChange={(event) => setRegisterEmail(event.target.value)} placeholder="Email aktif" autoComplete="email" required /></span></div>
              <div className="auth-field auth-field-compact"><label className="auth-field-label" htmlFor="register-password">Password</label><span className="auth-input-wrap"><input id="register-password" type="password" value={registerPassword} onChange={(event) => setRegisterPassword(event.target.value)} placeholder="Minimal 8 karakter" autoComplete="new-password" minLength={8} required /></span></div>
              <div className="auth-field auth-field-compact"><label className="auth-field-label" htmlFor="register-confirm-password">Konfirmasi Password</label><span className="auth-input-wrap"><input id="register-confirm-password" type="password" value={registerConfirmPassword} onChange={(event) => setRegisterConfirmPassword(event.target.value)} placeholder="Ulangi password" autoComplete="new-password" minLength={8} required /></span></div>
              <button className="auth-submit" type="submit" disabled={authSaving}>{authSaving ? 'Mengirim...' : 'Daftar dan Kirim OTP'}</button>
              <p className="auth-footnote">Role awal ditetapkan sebagai Viewer dan hanya Admin yang dapat mengubahnya.</p>
              <button className="auth-text-button" type="button" onClick={() => { setAuthMode('login'); setAuthError(''); setAuthNotice('') }}>Sudah punya akun? Masuk</button>
            </form>
          ) : (
            <form className="auth-card auth-login-card" onSubmit={handleLogin}>
              <div className="auth-login-brand"><h2>Masuk</h2><p className="auth-description">Masuk dengan akun APG StockTrack yang sudah terdaftar.</p></div>
              {authError && <div className="error-message auth-error" role="alert">{authError}</div>}
              {authNotice && <div className="success-message" role="status">{authNotice}</div>}
              {session ? (
                <button className="auth-submit" type="button" onClick={handleLogout} disabled={authSaving}>Keluar dari akun ini</button>
              ) : (
                <>
                  <div className="auth-field auth-field-compact"><label className="auth-field-label" htmlFor="login-email">Email</label><span className="auth-input-wrap"><svg className="auth-input-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></svg><input id="login-email" type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="Email" autoComplete="username" required /></span></div>
                  <div className="auth-field auth-field-compact"><label className="auth-field-label" htmlFor="login-password">Password</label><span className="auth-input-wrap"><svg className="auth-input-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v3" /></svg><input id="login-password" type={showPassword ? 'text' : 'password'} value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Password" autoComplete="current-password" required /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg></button></span></div>
                  <button className="auth-submit" type="submit" disabled={authSaving}>{authSaving ? 'Memproses...' : 'Masuk'}</button>
                  <p className="auth-footnote">Belum punya akun? Daftar untuk mulai menggunakan APG StockTrack setelah verifikasi email.</p>
                  <button className="auth-text-button" type="button" onClick={() => { setAuthMode('register'); setAuthError(''); setAuthNotice('') }}>Buat akun baru</button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img
            className="brand-icon"
            src="/apg-logo.jpeg"
            alt="Logo PT. Anugrah Persada Gemilang"
          />
          <div>
            <h2>APG StockTrack</h2>
            <span>Inventory Management</span>
          </div>
        </div>

        <div className="sidebar-scroll-area">
          <nav className="navigation">
            <p className="nav-label">MENU UTAMA</p>

            {visibleMenuItems.map((item) => (
              <button
                key={`${item.name}-${item.label}`}
                type="button"
                className={`nav-item ${
                  !item.action && activePage === item.name ? 'active' : ''
                }`}
                data-menu={item.action ? item.label : item.name}
                onClick={() => {
                  if (item.action === 'create-event') {
                    openRentalCreateDialog()
                    return
                  }
                  changePage(item.name)
                }}
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

        </div>

        <div
          className="sidebar-account"
          style={{ position: 'relative', padding: 0, border: 0, background: 'transparent' }}
        >
          {showAccountMenu && (
            <div
              role="menu"
              aria-label="Menu akun"
              style={{
                position: 'fixed',
                left: 16,
                bottom: 82,
                width: 'min(320px, calc(100vw - 32px))',
                padding: 10,
                border: '1px solid #e5e7eb',
                borderRadius: 16,
                background: '#ffffff',
                boxShadow: '0 12px 32px rgba(16, 24, 40, 0.18)',
                zIndex: 100,
                color: '#1f2937',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 9px 13px' }}>
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt=""
                    style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      background: '#fce7e7',
                      color: '#a61b29',
                      fontWeight: 700,
                    }}
                  >
                    {String(profile?.full_name || user?.email || 'P').trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <span style={{ minWidth: 0, display: 'grid', gap: 3 }}>
                  <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {profile?.full_name || 'Pengguna'}
                  </strong>
                  <span style={{ fontSize: 11, color: '#667085', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user?.email || (role === 'admin' ? 'Administrator' : role === 'staff' ? 'Staff' : 'Viewer')}
                  </span>
                </span>
              </div>

              <div style={{ height: 1, background: '#e5e7eb', margin: '2px 4px 7px' }} />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowAccountMenu(false)
                  changePage('Profil')
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  width: '100%',
                  padding: '11px 10px',
                  border: 0,
                  borderRadius: 9,
                  background: activePage === 'Profil' ? '#f3f4f6' : 'transparent',
                  color: '#273244',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <span aria-hidden="true" style={{ width: 19, fontSize: 16 }}>♙</span>
                Profil
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowAccountMenu(false)
                  changePage('Profil')
                  window.setTimeout(() => {
                    document.getElementById('profile-security-section')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }, 0)
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  width: '100%',
                  padding: '11px 10px',
                  border: 0,
                  borderRadius: 9,
                  background: 'transparent',
                  color: '#273244',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <span aria-hidden="true" style={{ width: 19, fontSize: 16 }}>⚙</span>
                Keamanan Akun
              </button>

              <div style={{ height: 1, background: '#e5e7eb', margin: '7px 4px' }} />

              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                disabled={authSaving}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 11,
                  width: '100%',
                  padding: '11px 10px',
                  border: 0,
                  borderRadius: 9,
                  background: 'transparent',
                  color: '#b4232f',
                  textAlign: 'left',
                  cursor: authSaving ? 'not-allowed' : 'pointer',
                  fontSize: 13,
                }}
              >
                <span aria-hidden="true" style={{ width: 19, fontSize: 16 }}>↪</span>
                {authSaving ? 'Memproses...' : 'Keluar'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowAccountMenu((visible) => !visible)}
            aria-label="Buka menu akun"
            aria-expanded={showAccountMenu}
            aria-haspopup="menu"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              padding: '10px 9px',
              border: showAccountMenu ? '1px solid #e5e7eb' : '1px solid transparent',
              borderRadius: 12,
              background: showAccountMenu ? '#f8fafc' : 'transparent',
              color: 'inherit',
              textAlign: 'left',
              cursor: 'pointer',
            }}
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt=""
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
              />
            ) : (
              <span
                aria-hidden="true"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  background: '#fce7e7',
                  color: '#a61b29',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {String(profile?.full_name || user?.email || 'P').trim().charAt(0).toUpperCase()}
              </span>
            )}
            <span style={{ minWidth: 0, flex: 1, display: 'grid', gap: 3 }}>
              <strong className="sidebar-account-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.full_name || user?.email || 'Pengguna'}
              </strong>
              <small className="sidebar-account-role">
                {role === 'admin' ? 'Administrator' : role === 'staff' ? 'Staff' : 'Viewer'}
              </small>
            </span>
            <span aria-hidden="true" style={{ color: '#98a2b3', fontSize: 18 }}>›</span>
          </button>
        </div>

        <div className="sidebar-footer">
          <span className="status-dot"></span>
          Sesi Supabase aktif
        </div>
      </aside>

      <main className={`main-content ${activePage === 'Dashboard' ? 'dashboard-main' : ''} ${activePage === 'Transaksi Stok' ? 'transaction-main' : ''} ${activePage === 'Data Barang' ? 'product-main' : ''}`}>
        <header className="topbar">
          <div>
            <p className="breadcrumb">Menu / {pageTitle}</p>
            <h1>
              {pageTitle}
              {activePage === 'Dashboard' && (
                <span className="dashboard-title-sparkle" aria-hidden="true">
                  {' '}🎉
                </span>
              )}
            </h1>
          </div>

          <div className="topbar-actions">
            {activePage === 'Dashboard' && (
              <>
                <label className="dashboard-search">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m16 16 4 4" />
                  </svg>
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Cari nama atau kode barang..."
                    aria-label="Cari barang di dashboard"
                  />
                </label>
                <div className="dashboard-notification-wrap">
                  <button
                    type="button"
                    className="dashboard-alert"
                    onClick={toggleNotifications}
                    aria-label="Buka notifikasi stok"
                    aria-expanded={showNotifications}
                    aria-haspopup="true"
                    title="Notifikasi stok"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                      <path d="M10 21h4" />
                    </svg>
                    {unreadNotificationItems.length > 0 && (
                      <span className="dashboard-alert-dot" />
                    )}
                  </button>

                  {showNotifications && (
                    <div className="notification-dropdown" role="dialog" aria-label="Notifikasi stok">
                      <div className="notification-heading">
                        <div>
                          <h3>Notifikasi Stok</h3>
                          <p>{notificationItems.length} barang perlu diperhatikan · {unreadNotificationItems.length} belum dibaca</p>
                        </div>
                        <button
                          type="button"
                          className="notification-close"
                          onClick={() => setShowNotifications(false)}
                          aria-label="Tutup notifikasi"
                        >
                          ×
                        </button>
                      </div>

                      {notificationItems.length === 0 ? (
                        <div className="notification-empty">
                          <span>✓</span>
                          <p>Semua stok barang dalam kondisi aman.</p>
                        </div>
                      ) : (
                        <div className="notification-list">
                          {notificationItems.map((product) => (
                            <button
                              type="button"
                              className="notification-item"
                              key={product.id}
                              onClick={() => {
                                setSearch(product.item_code || product.name || '')
                                changePage('Data Barang')
                              }}
                            >
                              <span className={`notification-status ${product.notificationType}`}>
                                {product.notificationType === 'empty' ? '!' : '⚠'}
                              </span>
                              <span className="notification-item-content">
                                <strong>{product.name}</strong>
                                <small>{product.item_code} · Stok: {formatNumber(product.current_stock)} · Minimum: {formatNumber(product.minimum_stock)}</small>
                                <em>{product.notificationType === 'empty' ? 'Stok habis' : 'Stok menipis'}</em>
                              </span>
                              <span className="notification-arrow">›</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
            <button className="refresh-button" onClick={refreshData}>
              ↻ Refresh Data
            </button>
          </div>
        </header>

        {error && modalType !== 'detail' && !rentalDialog && !showTransactionDialog && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {success && !showTransactionDialog && (
          <div className="success-message" role="status">
            {success}
          </div>
        )}

        {pageRenderers[activePage]()}

        <footer className="page-footer">
          APG StockTrack © 2026 — Sistem Monitoring Stok Barang
        </footer>
      </main>

      {renderModal()}
      {renderRentalDialog()}
      {renderTransactionDialog()}

      {selectedHistoryTransaction && (
        <div
          className="modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeTransactionDetail()
          }}
        >
          <section
            className="product-modal transaction-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-detail-title"
          >
            <div className="modal-header">
              <div>
                <h2 id="transaction-detail-title">Detail Transaksi</h2>
                <p>{selectedHistoryTransaction.transaction_code}</p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={closeTransactionDetail}
                aria-label="Tutup detail transaksi"
              >
                ×
              </button>
            </div>

            <div className="detail-info transaction-detail-info">
              <div>
                <span>Tanggal</span>
                <strong>{formatDate(selectedHistoryTransaction.transaction_date)}</strong>
              </div>
              <div>
                <span>Jenis transaksi</span>
                <strong>
                  {{
                    incoming: 'Barang Masuk',
                    outgoing: 'Barang Keluar',
                    return: 'Retur',
                  }[selectedHistoryTransaction.transaction_type] || selectedHistoryTransaction.transaction_type}
                </strong>
              </div>
              <div>
                <span>Status</span>
                <strong>{selectedHistoryTransaction.status}</strong>
              </div>
              <div>
                <span>Catatan</span>
                <strong>{selectedHistoryTransaction.notes || '-'}</strong>
              </div>
            </div>

            <h3 className="transaction-items-heading">Barang dalam transaksi</h3>
            <div className="table-wrapper transaction-detail-table">
              <table>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Barang</th>
                    <th>Jumlah</th>
                    <th>Satuan</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedHistoryTransaction.stock_transaction_items || []).map((item) => (
                    <tr key={item.id}>
                      <td>{item.products?.item_code || '-'}</td>
                      <td>{item.products?.name || 'Barang'}</td>
                      <td>{formatNumber(item.quantity)}</td>
                      <td>{item.products?.unit || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeTransactionDetail}
                disabled={saving}
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App