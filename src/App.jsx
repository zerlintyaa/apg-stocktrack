import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import './App.css'

const menuItems = [
  { name: 'Dashboard', icon: '▦' },
  { name: 'Data Barang', icon: '▤' },
  { name: 'Transaksi Stok', icon: '⇄' },
  { name: 'Riwayat Transaksi', icon: '▧' },
  { name: 'Riwayat Event', icon: '◷' },
  { name: 'Riwayat Aktivitas', icon: '◉' },
  { name: 'Laporan', icon: '▥' },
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

const formatDateTime = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const eventTypeNames = {
  product_created: 'Barang Ditambahkan',
  product_updated: 'Barang Diperbarui',
  product_deactivated: 'Barang Dinonaktifkan',
  transaction_created: 'Transaksi Dibuat',
  transaction_posted: 'Transaksi Diposting',
  transaction_cancelled: 'Transaksi Dibatalkan',
}

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authInitializing, setAuthInitializing] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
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
  const [showPassword, setShowPassword] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [products, setProducts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [eventLogs, setEventLogs] = useState([])
  const [eventLogsLoading, setEventLogsLoading] = useState(false)
  const [eventLogsError, setEventLogsError] = useState('')
  const [activityLogs, setActivityLogs] = useState([])
  const [activityLogsLoading, setActivityLogsLoading] = useState(false)
  const [activityLogsError, setActivityLogsError] = useState('')
  const [activitySearch, setActivitySearch] = useState('')
  const [activityTypeFilter, setActivityTypeFilter] = useState('all')
  const [activityStartDate, setActivityStartDate] = useState('')
  const [activityEndDate, setActivityEndDate] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [readNotificationKeys, setReadNotificationKeys] = useState(() => new Set())
  const [rentalEvents, setRentalEvents] = useState([])
  const [rentalEventsLoading, setRentalEventsLoading] = useState(false)
  const [rentalEventsError, setRentalEventsError] = useState('')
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
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [transactionProduct, setTransactionProduct] = useState('')
  const [transactionQuantity, setTransactionQuantity] = useState('')
  const [transactionNotes, setTransactionNotes] = useState('')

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

  async function fetchEventLogs() {
    setEventLogsLoading(true)
    setEventLogsError('')

    try {
      const { data, error } = await supabase
        .from('event_logs')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      const logs = data || []
      const userIdsNeedingNames = [
        ...new Set(
          logs
            .filter(
              (log) =>
                !(
                  log.user_name ||
                  log.full_name ||
                  log.actor_name ||
                  log.username
                ) &&
                (log.user_id || log.actor_id || log.created_by)
            )
            .map((log) => log.user_id || log.actor_id || log.created_by)
        ),
      ]

      let profileNames = new Map()
      if (userIdsNeedingNames.length > 0) {
        const { data: profiles, error: profileNamesError } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', userIdsNeedingNames)

        if (profileNamesError) throw profileNamesError
        profileNames = new Map(
          (profiles || []).map((item) => [item.user_id, item.full_name])
        )
      }

      setEventLogs(
        logs.map((log) => {
          const timestamp =
            log.created_at || log.event_time || log.timestamp

          return {
            ...log,
            displayUserName:
              log.user_name ||
              log.full_name ||
              log.actor_name ||
              log.username ||
              profileNames.get(log.user_id || log.actor_id || log.created_by) ||
              log.user_email ||
              'Nama pengguna tidak tersedia',
            displayTimestamp: formatDateTime(timestamp),
          }
        })
      )
    } catch (err) {
      setEventLogsError(`Gagal memuat riwayat event: ${err.message}`)
      setEventLogs([])
    } finally {
      setEventLogsLoading(false)
    }
  }

  async function refreshData() {
    if (activePage === 'Riwayat Aktivitas') {
      await fetchActivityLogs()
      return
    }

    if (activePage === 'Riwayat Event') {
      await fetchEventLogs()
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

        setSession(nextSession)
        setAuthError('')
      }
    )

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return
      if (sessionError) setAuthError(sessionError.message)
      setSession(data?.session || null)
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
  }, [])

  // Profil menentukan hak akses; data aplikasi baru dimuat setelah profil valid.
  useEffect(() => {
    let cancelled = false

    async function loadAuthenticatedProfile() {
      if (!session?.user) {
        setProfile(null)
        setProfileLoading(false)
        setProducts([])
        setTransactions([])
        setEventLogs([])
        setEventLogsError('')
        setLoading(false)
        setProfileLoading(false)
        return
      }

      setLoading(true)
      setProfileLoading(true)
      setAuthError('')

      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, full_name, role, must_change_password')
        .eq('user_id', session.user.id)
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
  }, [session?.user?.id])

  const user = session?.user || null
  useEffect(() => {
    if (!user?.id) {
      setReadNotificationKeys(new Set())
      return
    }

    try {
      const stored = localStorage.getItem(`apg-stocktrack-read-notifications:${user.id}`)
      const parsed = stored ? JSON.parse(stored) : []
      setReadNotificationKeys(new Set(Array.isArray(parsed) ? parsed : []))
    } catch {
      setReadNotificationKeys(new Set())
    }
  }, [user?.id])

  const role = profile?.role || ''
  const isAdmin = role === 'admin'
  const canCreateTransactions = role === 'admin' || role === 'staff'

  const visibleMenuItems = menuItems.filter((item) => {
    if (item.name === 'Transaksi Stok') return canCreateTransactions
    return true
  })

  useEffect(() => {
    if (!canCreateTransactions && activePage === 'Transaksi Stok') {
      setActivePage('Dashboard')
    }
  }, [canCreateTransactions, activePage])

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
    setShowNotifications(false)
    setActivePage(page)
    setError('')
    setSuccess('')
    closeModal()
    if (page === 'Riwayat Event') fetchEventLogs()
    if (page === 'Riwayat Aktivitas') fetchActivityLogs()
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

  function openRentalManageDialog(rentalEvent) {
    setRentalDialog({ type: 'manage', event: rentalEvent })
    setRentalAction('')
    setRentalOutgoingQuantities({})
    setRentalReturnQuantities({})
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

  function openAddModal() {
    setFormProduct({
      item_code: '',
      name: '',
      unit: '',
      minimum_stock: '',
    })
    setSelectedProduct(null)
    setModalType('add')
    setError('')
    setSuccess('')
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

  function openTransactionDetail(transaction) {
    setSelectedHistoryTransaction(transaction)
    setError('')
  }

  function closeTransactionDetail() {
    setSelectedHistoryTransaction(null)
  }

  async function handleCancelTransaction(transaction) {
    if (!isAdmin || !transaction || transaction.status !== 'posted' || saving) {
      return
    }

    const confirmed = window.confirm(
      `Batalkan transaksi ${transaction.transaction_code}? Stok barang pada transaksi ini akan dikembalikan otomatis.`
    )

    if (!confirmed) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { data, error: cancelError } = await supabase
        .from('stock_transactions')
        .update({ status: 'cancelled' })
        .eq('id', transaction.id)
        .eq('status', 'posted')
        .select('id, status')
        .maybeSingle()

      if (cancelError) throw cancelError
      if (!data) {
        throw new Error(
          'Transaksi tidak berubah. Pastikan transaksi masih berstatus posted dan akun memiliki izin Admin.'
        )
      }

      setSuccess(
        `Transaksi ${transaction.transaction_code} berhasil dibatalkan. Stok telah disesuaikan otomatis.`
      )
      closeTransactionDetail()
      await Promise.all([fetchProducts(), fetchTransactions()])
    } catch (err) {
      setError(`Gagal membatalkan transaksi: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  // MEMBUAT TRANSAKSI STOK
  async function handleCreateTransaction(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const quantity = Number(transactionQuantity)
    const product = products.find(
      (item) => String(item.id) === String(transactionProduct)
    )

    if (!product) {
      setError('Silakan pilih barang terlebih dahulu.')
      return
    }

    if (product.is_active === false) {
      setError('Barang tersebut sudah tidak aktif.')
      return
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Jumlah transaksi harus lebih dari 0.')
      return
    }

    if (
      transactionType === 'outgoing' &&
      quantity > Number(product.current_stock || 0)
    ) {
      setError(
        `Stok ${product.name} tidak mencukupi. Stok saat ini: ${formatNumber(product.current_stock)}.`
      )
      return
    }

    setSaving(true)

    try {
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

      setSuccess(
        `Transaksi ${transactionCode} berhasil disimpan dan stok telah diperbarui.`
      )

      setTransactionProduct('')
      setTransactionQuantity('')
      setTransactionNotes('')

      await Promise.all([fetchProducts(), fetchTransactions()])
    } catch (err) {
      setError(err.message)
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
  function renderProductTable(data) {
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
                <td>{index + 1}</td>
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
    return (
      <section className="table-section">
        <div className="section-heading product-heading">
          <div>
            <h2>Data Barang</h2>
            <p>Daftar seluruh barang yang terdaftar di database APG.</p>
          </div>

          {isAdmin && (
            <button
              type="button"
              className="primary-button"
              onClick={openAddModal}
            >
              + Tambah Barang
            </button>
          )}
        </div>

        <div className="product-toolbar">
          <input
            className="search-input"
            type="text"
            placeholder="Cari kode atau nama barang..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <span className="data-count">
            {filteredProducts.length} barang
          </span>
        </div>

        {renderProductTable(filteredProducts)}
      </section>
    )
  }

  // HALAMAN TRANSAKSI STOK
  function renderTransactionPage() {
    return (
      <section className="table-section">
        <div className="section-heading">
          <div>
            <h2>Transaksi Stok</h2>
            <p>Catat barang masuk, barang keluar, dan retur barang.</p>
          </div>
        </div>

        <form className="transaction-form" onSubmit={handleCreateTransaction}>
          <label>
            Jenis Transaksi
            <select
              value={transactionType}
              onChange={(event) => setTransactionType(event.target.value)}
            >
              <option value="incoming">Barang Masuk</option>
              <option value="outgoing">Barang Keluar</option>
              <option value="return">Retur</option>
            </select>
          </label>

          <label>
            Tanggal Transaksi
            <input
              type="date"
              value={transactionDate}
              onChange={(event) => setTransactionDate(event.target.value)}
              required
            />
          </label>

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
                  {product.item_code} - {product.name} (Stok: {formatNumber(product.current_stock)})
                </option>
              ))}
            </select>
          </label>

          <label>
            Jumlah
            <input
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Masukkan jumlah"
              value={transactionQuantity}
              onChange={(event) => setTransactionQuantity(event.target.value)}
              required
            />
          </label>

          <label>
            Catatan
            <textarea
              rows="3"
              placeholder="Catatan transaksi (opsional)"
              value={transactionNotes}
              onChange={(event) => setTransactionNotes(event.target.value)}
            />
          </label>

          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
          </button>
        </form>

        <p className="loading-text">
          Transaksi yang berhasil disimpan akan langsung memperbarui stok barang.
        </p>
      </section>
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
      <section className="table-section">
        <div className="section-heading">
          <div>
            <h2>Riwayat Transaksi</h2>
            <p>Daftar aktivitas transaksi stok barang.</p>
          </div>
          <span className="data-count">{transactions.length} transaksi</span>
        </div>

        {loading ? (
          <p className="loading-text">Memuat riwayat transaksi...</p>
        ) : transactions.length === 0 ? (
          <p className="loading-text">Belum ada transaksi.</p>
        ) : (
          <div className="table-wrapper">
            <table>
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
                      <td>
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
                          className={`status-badge ${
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
                          {isAdmin && transaction.status === 'posted' && (
                            <button
                              type="button"
                              className="danger-button history-action-button"
                              onClick={() => handleCancelTransaction(transaction)}
                              disabled={saving}
                            >
                              Batalkan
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

    function resetActivityFilters() {
      setActivitySearch('')
      setActivityTypeFilter('all')
      setActivityStartDate('')
      setActivityEndDate('')
    }

    return (
      <section className="table-section">
        <div className="section-heading">
          <div>
            <h2>Riwayat Aktivitas</h2>
            <p>Catatan tindakan Admin dan Staff selama menggunakan sistem.</p>
          </div>
          <span className="data-count">{filteredActivityLogs.length} dari {activityLogs.length} aktivitas</span>
        </div>

        <div className="activity-filter-panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '18px', alignItems: 'end' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            Cari aktivitas / pengguna
            <input type="search" value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Nama pengguna atau aktivitas..." />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            Jenis aktivitas
            <select value={activityTypeFilter} onChange={(event) => setActivityTypeFilter(event.target.value)}>
              <option value="all">Semua aktivitas</option>
              <option value="product">Barang</option>
              <option value="transaction">Transaksi stok</option>
              <option value="event">Event & pengembalian</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            Dari tanggal
            <input type="date" value={activityStartDate} max={activityEndDate || undefined} onChange={(event) => setActivityStartDate(event.target.value)} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            Sampai tanggal
            <input type="date" value={activityEndDate} min={activityStartDate || undefined} onChange={(event) => setActivityEndDate(event.target.value)} />
          </label>
          <button type="button" className="secondary-button" onClick={resetActivityFilters}>Reset Filter</button>
        </div>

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
          <div className="table-wrapper">
            <table>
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
                {filteredActivityLogs.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDateTime(item.created_at)}</td>
                    <td>
                      <div>{item.actor?.full_name || 'Pengguna tidak diketahui'}</div>
                      <small>{item.actor?.role === 'admin' ? 'Admin' : 'Staff'}</small>
                    </td>
                    <td>{activityNames[item.event_name] || item.event_name}</td>
                    <td>{item.event_name === 'transaction_posted'
                      ? (item.description || '').replace('berhasil diproses', 'berhasil diposting') || '-'
                      : item.description || '-'}</td>
                    <td>{item.entity_type || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  function renderEventHistoryPage() {
    return (
      <section className="table-section event-history-section">
        <div className="section-heading">
          <div>
            <h2>Riwayat Event</h2>
            <p>Aktivitas terbaru yang tercatat di APG StockTrack.</p>
          </div>
          <span className="data-count">{eventLogs.length} aktivitas</span>
        </div>

        {eventLogsLoading ? (
          <div className="event-history-state" role="status">
            <span className="event-loading-indicator" aria-hidden="true" />
            <p>Memuat riwayat event...</p>
          </div>
        ) : eventLogsError ? (
          <div className="event-history-error" role="alert">
            <p>{eventLogsError}</p>
            <button
              type="button"
              className="secondary-button"
              onClick={fetchEventLogs}
            >
              Coba lagi
            </button>
          </div>
        ) : eventLogs.length === 0 ? (
          <div className="event-history-state">
            <span className="event-empty-icon" aria-hidden="true">◷</span>
            <h3>Belum ada aktivitas</h3>
            <p>Event yang tercatat akan muncul di halaman ini.</p>
          </div>
        ) : (
          <ol className="event-timeline">
            {eventLogs.map((eventLog) => {
              const eventType =
                eventLog.event_type ||
                eventLog.activity_type ||
                eventLog.action ||
                eventLog.event_name ||
                'event'
              const activityName =
                eventLog.activity_name ||
                eventTypeNames[eventType] ||
                String(eventType).replace(/_/g, ' ')
              const rawDescription =
                eventLog.description ?? eventLog.details ?? eventLog.message
              const description =
                typeof rawDescription === 'string'
                  ? rawDescription
                  : rawDescription
                    ? JSON.stringify(rawDescription)
                    : 'Deskripsi tidak tersedia.'
              const timestamp =
                eventLog.created_at || eventLog.event_time || eventLog.timestamp

              return (
                <li className="event-timeline-item" key={eventLog.id}>
                  <span
                    className={`event-marker ${
                      String(eventType).startsWith('transaction')
                        ? 'transaction-event'
                        : 'product-event'
                    }`}
                    aria-hidden="true"
                  >
                    {String(eventType).startsWith('transaction') ? '⇄' : '▦'}
                  </span>
                  <article className="event-log-card">
                    <div className="event-log-heading">
                      <h3>{activityName}</h3>
                      <time dateTime={timestamp || undefined}>
                        {eventLog.displayTimestamp}
                      </time>
                    </div>
                    <p className="event-log-description">{description}</p>
                    <p className="event-log-user">
                      <span aria-hidden="true">●</span>
                      {eventLog.displayUserName}
                    </p>
                  </article>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    )
  }

  // HALAMAN LAPORAN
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

    return (
      <section className="table-section">
        <div className="section-heading">
          <div>
            <h2>Laporan Stok</h2>
            <p>Ringkasan kondisi persediaan dan aktivitas transaksi.</p>
          </div>
          <button className="refresh-button" onClick={() => window.print()}>
            Cetak Laporan
          </button>
        </div>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple">▦</div>
            <div>
              <p>Total Jenis Barang Aktif</p>
              <h2>{totalProducts}</h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue">▣</div>
            <div>
              <p>Total Stok</p>
              <h2>{formatNumber(totalStock)}</h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon red">↓</div>
            <div>
              <p>Barang Keluar</p>
              <h2>{outgoingCount}</h2>
              <span>Transaksi diposting</span>
            </div>
          </div>
        </section>

        <div className="report-summary">
          <h3>Ringkasan Transaksi</h3>
          <p>Barang masuk: <strong>{incomingCount}</strong> transaksi</p>
          <p>Barang keluar: <strong>{outgoingCount}</strong> transaksi</p>
          <p>Retur: <strong>{returnCount}</strong> transaksi</p>
          <p>Total transaksi: <strong>{transactions.length}</strong></p>
        </div>

        <div className="section-heading">
          <h2>Rekap Persediaan Barang</h2>
        </div>
        {renderProductTable(products)}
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
                  melalui menu Transaksi Stok.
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

  const pageRenderers = {
    Dashboard: renderDashboard,
    'Data Barang': renderProductPage,
    'Transaksi Stok': renderTransactionPage,
    'Riwayat Transaksi': renderHistoryPage,
    'Riwayat Event': renderEventHistoryPage,
    'Riwayat Aktivitas': renderActivityHistoryPage,
    Laporan: renderReportPage,
  }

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
          <form className="auth-card auth-login-card" onSubmit={handleLogin}>
            <div className="auth-login-brand">
              <p className="auth-description">
                Masuk dengan akun APG StockTrack yang sudah terdaftar.
              </p>
            </div>

            {authError && (
              <div className="error-message auth-error" role="alert">
                {authError}
              </div>
            )}

            {authNotice && (
              <div className="success-message" role="status">
                {authNotice}
              </div>
            )}

            {session ? (
              <button
                className="auth-submit"
                type="button"
                onClick={handleLogout}
                disabled={authSaving}
              >
                Keluar dari akun ini
              </button>
            ) : (
              <>
                <div className="auth-field auth-field-compact">
                  <label className="auth-field-label" htmlFor="login-email">
                    Email
                  </label>
                  <span className="auth-input-wrap">
                    <svg
                      className="auth-input-icon"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <rect x="3" y="5" width="18" height="14" rx="3" />
                      <path d="m4 7 8 6 8-6" />
                    </svg>
                    <input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(event) => setLoginEmail(event.target.value)}
                      placeholder="Email"
                      autoComplete="username"
                      required
                    />
                  </span>
                </div>

                <div className="auth-field auth-field-compact">
                  <label className="auth-field-label" htmlFor="login-password">
                    Password
                  </label>
                  <span className="auth-input-wrap">
                    <svg
                      className="auth-input-icon"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <rect x="4" y="10" width="16" height="11" rx="2.5" />
                      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                      <path d="M12 14v3" />
                    </svg>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(event) => setLoginPassword(event.target.value)}
                      placeholder="Password"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={
                        showPassword
                          ? 'Sembunyikan password'
                          : 'Tampilkan password'
                      }
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
                        <circle cx="12" cy="12" r="2.5" />
                      </svg>
                    </button>
                  </span>
                </div>

                <button className="auth-submit" type="submit" disabled={authSaving}>
                  {authSaving ? 'Memproses...' : 'Masuk'}
                </button>
                <p className="auth-footnote">
                  Jika belum memiliki akses, hubungi administrator.
                </p>
              </>
            )}
          </form>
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

        <nav className="navigation">
          <p className="nav-label">MENU UTAMA</p>

          {visibleMenuItems.map((item) => (
            <button
              key={item.name}
              type="button"
              className={`nav-item ${
                activePage === item.name ? 'active' : ''
              }`}
              data-menu={item.name}
              onClick={() => changePage(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-account">
          <div className="sidebar-account-name">
            {profile?.full_name || user?.email || 'Pengguna'}
          </div>
          <div className="sidebar-account-role">
            {role === 'admin' ? 'Administrator' : role === 'staff' ? 'Staff' : 'Viewer'}
          </div>
          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
            disabled={authSaving}
          >
            Keluar
          </button>
        </div>

        <div className="sidebar-footer">
          <span className="status-dot"></span>
          Sesi Supabase aktif
        </div>
      </aside>

      <main className={`main-content ${activePage === 'Dashboard' ? 'dashboard-main' : ''}`}>
        <header className="topbar">
          <div>
            <p className="breadcrumb">Menu / {activePage}</p>
            <h1>
              {activePage}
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

        {error && modalType !== 'detail' && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {success && (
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
              {isAdmin && selectedHistoryTransaction.status === 'posted' && (
                <button
                  type="button"
                  className="danger-button"
                  onClick={() => handleCancelTransaction(selectedHistoryTransaction)}
                  disabled={saving}
                >
                  {saving ? 'Memproses...' : 'Batalkan Transaksi'}
                </button>
              )}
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