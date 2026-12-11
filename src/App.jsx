import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import './App.css'

const menuItems = [
  { name: 'Dashboard', icon: '▦' },
  { name: 'Data Barang', icon: '▤' },
  { name: 'Transaksi Stok', icon: '⇄' },
  { name: 'Riwayat Transaksi', icon: '▧' },
  { name: 'Riwayat Event', icon: '◷' },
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

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authInitializing, setAuthInitializing] = useState(true)
  const [profileLoading, setProfileLoading] = useState(false)
  const [authSaving, setAuthSaving] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [products, setProducts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [eventTypeFilter, setEventTypeFilter] = useState('all')
  const [expandedEventId, setExpandedEventId] = useState(null)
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
  const [transactionEventName, setTransactionEventName] = useState('')
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10)
  )
  const [transactionItems, setTransactionItems] = useState([
    { productId: '', quantity: '' },
  ])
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
        transaction_code,
        event_name,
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
    setTransactions(data || [])
  }

  async function refreshData() {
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

  // Memulihkan sesi login dan memantau perubahan autentikasi.
  useEffect(() => {
    let mounted = true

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

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession)
        setAuthError('')
      }
    )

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
        setLoading(false)
        setProfileLoading(false)
        return
      }

      setLoading(true)
      setProfileLoading(true)
      setAuthError('')

      const { data, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, full_name, role')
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

    const { error: loginError } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    })

    if (loginError) setAuthError(loginError.message)
    else setLoginPassword('')

    setAuthSaving(false)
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

  const filteredProducts = useMemo(() => {
    const keyword = search.toLowerCase().trim()

    return products.filter((product) =>
      `${product.item_code} ${product.name}`.toLowerCase().includes(keyword)
    )
  }, [products, search])

  function changePage(page) {
    setActivePage(page)
    setError('')
    setSuccess('')
    closeModal()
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

  function addTransactionItem() {
    setTransactionItems((currentItems) => [
      ...currentItems,
      { productId: '', quantity: '' },
    ])
  }

  function updateTransactionItem(index, field, value) {
    setTransactionItems((currentItems) =>
      currentItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    )
  }

  function removeTransactionItem(index) {
    setTransactionItems((currentItems) =>
      currentItems.length > 1
        ? currentItems.filter((_, itemIndex) => itemIndex !== index)
        : currentItems
    )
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

    const eventName = transactionEventName.trim()
    const items = transactionItems.map((item) => ({
      product: products.find(
        (product) => String(product.id) === String(item.productId)
      ),
      quantity: Number(item.quantity),
    }))

    if (!eventName) {
      setError('Nama event wajib diisi.')
      return
    }

    if (items.length === 0) {
      setError('Tambahkan minimal satu barang ke event.')
      return
    }

    const selectedProductIds = new Set()
    for (const item of items) {
      if (!item.product) {
        setError('Pilih barang untuk setiap baris event.')
        return
      }

      if (selectedProductIds.has(item.product.id)) {
        setError('Barang yang sama hanya boleh ditambahkan satu kali per event.')
        return
      }
      selectedProductIds.add(item.product.id)

      if (item.product.is_active === false) {
        setError(`Barang ${item.product.name} sudah tidak aktif.`)
        return
      }

      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        setError(`Jumlah untuk barang ${item.product.name} harus lebih dari 0.`)
        return
      }

      if (
        transactionType === 'outgoing' &&
        item.quantity > Number(item.product.current_stock || 0)
      ) {
        setError(
          `Stok ${item.product.name} tidak mencukupi. Stok saat ini: ${formatNumber(item.product.current_stock)}.`
        )
        return
      }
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
            event_name: eventName,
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
        .insert(
          items.map((item) => ({
            transaction_id: transaction.id,
            product_id: item.product.id,
            quantity: item.quantity,
          }))
        )

      if (itemError) throw itemError

      const { error: postingError } = await supabase
        .from('stock_transactions')
        .update({ status: 'posted' })
        .eq('id', transaction.id)

      if (postingError) throw postingError

      setSuccess(
        `Transaksi ${transactionCode} berhasil disimpan dan stok telah diperbarui.`
      )

      setTransactionItems([{ productId: '', quantity: '' }])
      setTransactionEventName('')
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
    return (
      <>
        <section className="welcome">
          <div>
            <h2>Selamat datang di APG StockTrack</h2>
            <p>Pantau persediaan dan aktivitas stok barang dengan mudah.</p>
          </div>
          <div className="welcome-icon">📦</div>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple">▦</div>
            <div>
              <p>Total Jenis Barang</p>
              <h2>{loading ? '...' : totalProducts}</h2>
              <span>Barang aktif</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon blue">▣</div>
            <div>
              <p>Total Stok</p>
              <h2>{loading ? '...' : formatNumber(totalStock)}</h2>
              <span>Akumulasi stok barang aktif</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon red">!</div>
            <div>
              <p>Stok Habis</p>
              <h2>{loading ? '...' : emptyStock}</h2>
              <span>Barang dengan stok nol atau kurang</span>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">⚠</div>
            <div>
              <p>Stok Menipis</p>
              <h2>{loading ? '...' : lowStock}</h2>
              <span>Berdasarkan batas minimum</span>
            </div>
          </div>
        </section>

        <section className="table-section">
          <div className="section-heading">
            <div>
              <h2>Daftar Barang</h2>
              <p>Data persediaan barang dari database APG.</p>
            </div>
            <button
              className="refresh-button"
              onClick={() => changePage('Data Barang')}
            >
              Lihat Semua Barang →
            </button>
          </div>

          {renderProductTable(activeProducts.slice(0, 10))}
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
            Nama Event
            <input
              type="text"
              maxLength={100}
              placeholder="Contoh: Bazaar Ramadhan APG"
              value={transactionEventName}
              onChange={(event) => setTransactionEventName(event.target.value)}
              required
            />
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

          <div className="transaction-items-editor">
            <div className="transaction-items-editor-header">
              <div>
                <h3>Barang untuk event ini</h3>
                <p>Tambahkan satu atau beberapa barang beserta jumlahnya.</p>
              </div>
              <button
                type="button"
                className="secondary-button add-transaction-item"
                onClick={addTransactionItem}
                disabled={transactionItems.length >= activeProducts.length}
              >
                + Tambah Barang
              </button>
            </div>

            <div className="transaction-item-list">
              {transactionItems.map((item, index) => {
                const otherSelectedProductIds = transactionItems
                  .filter((_, itemIndex) => itemIndex !== index)
                  .map((transactionItem) =>
                    String(transactionItem.productId)
                  )

                return (
                  <div className="transaction-item-row" key={index}>
                    <label>
                      Barang {index + 1}
                      <select
                        value={item.productId}
                        onChange={(event) =>
                          updateTransactionItem(
                            index,
                            'productId',
                            event.target.value
                          )
                        }
                        required
                      >
                        <option value="">-- Pilih barang --</option>
                        {activeProducts
                          .filter(
                            (product) =>
                              String(product.id) === String(item.productId) ||
                              !otherSelectedProductIds.includes(
                                String(product.id)
                              )
                          )
                          .map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.item_code} - {product.name} (Stok:{' '}
                              {formatNumber(product.current_stock)})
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
                        value={item.quantity}
                        onChange={(event) =>
                          updateTransactionItem(
                            index,
                            'quantity',
                            event.target.value
                          )
                        }
                        required
                      />
                    </label>

                    <button
                      type="button"
                      className="remove-transaction-item"
                      onClick={() => removeTransactionItem(index)}
                      disabled={transactionItems.length === 1}
                      aria-label={`Hapus barang ${index + 1}`}
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </div>
          </div>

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

  // HALAMAN RIWAYAT EVENT
  function renderEventHistoryPage() {
    const typeNames = {
      incoming: 'Barang Masuk',
      outgoing: 'Barang Keluar',
      return: 'Retur',
    }
    const typeIcons = {
      incoming: '+',
      outgoing: '−',
      return: '↩',
    }
    const eventFilters = [
      { id: 'all', label: 'Semua Event' },
      { id: 'incoming', label: 'Barang Masuk' },
      { id: 'outgoing', label: 'Barang Keluar' },
      { id: 'return', label: 'Retur' },
    ]
    const filteredEvents = transactions.filter(
      (transaction) =>
        eventTypeFilter === 'all' ||
        transaction.transaction_type === eventTypeFilter
    )
    const statusNames = {
      posted: 'Selesai',
      cancelled: 'Dibatalkan',
      draft: 'Draft',
    }

    return (
      <div className="event-history-page">
        <section className="event-overview">
          <div>
            <p className="event-overview-kicker">AKTIVITAS PERSEDIAAN</p>
            <h2>Riwayat event stok</h2>
            <p>
              Telusuri setiap barang masuk, barang keluar, dan retur dalam satu
              timeline.
            </p>
          </div>
          <div className="event-total">
            <strong>{loading ? '...' : transactions.length}</strong>
            <span>Total event</span>
          </div>
        </section>

        <div className="event-filters" role="group" aria-label="Filter jenis event">
          {eventFilters.map((filter) => {
            const count =
              filter.id === 'all'
                ? transactions.length
                : transactions.filter(
                    (transaction) =>
                      transaction.transaction_type === filter.id
                  ).length

            return (
              <button
                key={filter.id}
                type="button"
                className={`event-filter ${
                  eventTypeFilter === filter.id ? 'active' : ''
                }`}
                onClick={() => setEventTypeFilter(filter.id)}
                aria-pressed={eventTypeFilter === filter.id}
              >
                {filter.label}
                <span>{loading ? '...' : count}</span>
              </button>
            )
          })}
        </div>

        {loading ? (
          <p className="loading-text">Memuat riwayat event...</p>
        ) : filteredEvents.length === 0 ? (
          <div className="event-empty-state">
            <span aria-hidden="true">◷</span>
            <h3>Belum ada event</h3>
            <p>
              {eventTypeFilter === 'all'
                ? 'Aktivitas transaksi stok akan tampil di sini.'
                : `Belum ada event ${typeNames[eventTypeFilter]?.toLowerCase() || ''}.`}
            </p>
          </div>
        ) : (
          <div className="event-timeline">
            {filteredEvents.map((transaction) => {
              const items = transaction.stock_transaction_items || []
              const transactionType =
                typeNames[transaction.transaction_type] ||
                transaction.transaction_type
              const statusClass =
                transaction.status === 'posted'
                  ? 'available'
                  : transaction.status === 'cancelled'
                    ? 'empty'
                    : 'low'
              const isExpanded = expandedEventId === transaction.id
              const eventDetailsId = `event-details-${transaction.id}`

              return (
                <article
                  className={`event-card event-${transaction.transaction_type}`}
                  key={transaction.id}
                >
                  <div className="event-marker" aria-hidden="true">
                    {typeIcons[transaction.transaction_type] || '•'}
                  </div>
                  <div className="event-card-body">
                    <div className="event-card-topline">
                      <time dateTime={transaction.transaction_date || undefined}>
                        {formatDate(transaction.transaction_date)}
                      </time>
                      <span
                        className={`event-type event-type-${transaction.transaction_type}`}
                      >
                        {transactionType}
                      </span>
                    </div>

                    <div className="event-card-heading">
                      <button
                        type="button"
                        className="event-name-toggle"
                        onClick={() =>
                          setExpandedEventId((currentId) =>
                            currentId === transaction.id ? null : transaction.id
                          )
                        }
                        aria-expanded={isExpanded}
                        aria-controls={isExpanded ? eventDetailsId : undefined}
                      >
                        <span className="event-name-content">
                          <h3>
                            {transaction.event_name ||
                              `${transactionType} - ${transaction.transaction_code}`}
                          </h3>
                          <span className="event-code">
                            {transactionType} · {transaction.transaction_code}
                          </span>
                        </span>
                        <span
                          className="event-toggle-indicator"
                          aria-hidden="true"
                        >
                          {isExpanded ? '−' : '+'}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="secondary-button history-action-button"
                        onClick={() => openTransactionDetail(transaction)}
                      >
                        Lihat detail
                      </button>
                    </div>

                    {isExpanded && (
                      <div
                        className="event-expanded-content"
                        id={eventDetailsId}
                      >
                        <div className="event-expanded-status">
                          <span>Status event</span>
                          <span className={`status-badge ${statusClass}`}>
                            {statusNames[transaction.status] ||
                              transaction.status}
                          </span>
                        </div>
                        <div className="event-items-section">
                          <div className="event-items-heading">
                            <h4>Barang dalam event</h4>
                            <span>{items.length} barang</span>
                          </div>
                          <div className="event-items">
                            {items.length > 0 ? (
                              items.map((item) => (
                                <div className="event-item" key={item.id}>
                                  <span
                                    className="event-item-icon"
                                    aria-hidden="true"
                                  >
                                    ▦
                                  </span>
                                  <div className="event-item-name">
                                    <strong>
                                      {item.products?.name || 'Barang'}
                                    </strong>
                                    <span>
                                      {item.products?.item_code || 'Tanpa kode'}
                                    </span>
                                  </div>
                                  <strong className="event-item-quantity">
                                    {formatNumber(item.quantity)}{' '}
                                    {item.products?.unit || ''}
                                  </strong>
                                </div>
                              ))
                            ) : (
                              <p className="event-no-items">
                                Tidak ada rincian barang pada event ini.
                              </p>
                            )}
                          </div>
                        </div>
                        {transaction.notes && (
                          <p className="event-note">{transaction.notes}</p>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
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
    const eventTypeNames = {
      incoming: 'Barang Masuk',
      outgoing: 'Barang Keluar',
      return: 'Retur',
    }
    const eventStatusNames = {
      posted: 'Selesai',
      cancelled: 'Dibatalkan',
      draft: 'Draft',
    }

    return (
      <section className="table-section">
        <div className="section-heading">
          <div>
            <h2>Laporan Stok</h2>
            <p>Ringkasan persediaan dan aktivitas event stok.</p>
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

          <div className="stat-card">
            <div className="stat-icon green">◷</div>
            <div>
              <p>Total Event Stok</p>
              <h2>{transactions.length}</h2>
              <span>Semua jenis dan status event</span>
            </div>
          </div>
        </section>

        <div className="report-summary">
          <h3>Ringkasan Event</h3>
          <p>Barang masuk: <strong>{incomingCount}</strong> event</p>
          <p>Barang keluar: <strong>{outgoingCount}</strong> event</p>
          <p>Retur: <strong>{returnCount}</strong> event</p>
          <p>Total event: <strong>{transactions.length}</strong></p>
        </div>

        <section className="report-event-panel">
          <div className="report-event-heading">
            <div>
              <h2>Aktivitas Event Terbaru</h2>
              <p>Event stok terbaru beserta barang yang tercatat.</p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => changePage('Riwayat Event')}
            >
              Lihat semua event →
            </button>
          </div>

          {loading ? (
            <p className="loading-text">Memuat aktivitas event...</p>
          ) : transactions.length === 0 ? (
            <p className="loading-text">Belum ada event stok.</p>
          ) : (
            <div className="report-event-list">
              {transactions.slice(0, 5).map((transaction) => {
                const items = transaction.stock_transaction_items || []
                const eventType =
                  eventTypeNames[transaction.transaction_type] ||
                  transaction.transaction_type
                const statusClass =
                  transaction.status === 'posted'
                    ? 'available'
                    : transaction.status === 'cancelled'
                      ? 'empty'
                      : 'low'

                return (
                  <article
                    className={`report-event-row report-event-${transaction.transaction_type}`}
                    key={transaction.id}
                  >
                    <span className="report-event-icon" aria-hidden="true">
                      {transaction.transaction_type === 'incoming'
                        ? '+'
                        : transaction.transaction_type === 'outgoing'
                          ? '−'
                          : '↩'}
                    </span>
                    <div className="report-event-content">
                      <div className="report-event-title-line">
                        <h3>
                          {transaction.event_name ||
                            `${eventType} - ${transaction.transaction_code}`}
                        </h3>
                        <time>
                          {formatDate(transaction.transaction_date)}
                        </time>
                      </div>
                      <div className="report-event-meta">
                        <span>{eventType}</span>
                        <span>{transaction.transaction_code}</span>
                        <span className={`status-badge ${statusClass}`}>
                          {eventStatusNames[transaction.status] ||
                            transaction.status}
                        </span>
                      </div>
                      <div className="report-event-products">
                        {items.length > 0 ? (
                          items.map((item) => (
                            <span key={item.id}>
                              {item.products?.name || 'Barang'} ·{' '}
                              {formatNumber(item.quantity)}{' '}
                              {item.products?.unit || ''}
                            </span>
                          ))
                        ) : (
                          <span>Tidak ada rincian barang</span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="secondary-button history-action-button report-event-detail"
                      onClick={() => openTransactionDetail(transaction)}
                    >
                      Detail
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </section>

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
      <div className="auth-screen">
        <form className="auth-card" onSubmit={handleLogin}>
          <img
            className="auth-brand-icon"
            src="/apg-logo.jpeg"
            alt="Logo PT. Anugrah Persada Gemilang"
          />
          <p className="auth-eyebrow">INVENTORY MANAGEMENT</p>
          <h1>APG StockTrack</h1>
          <p className="auth-description">
            Masuk menggunakan akun yang telah didaftarkan oleh administrator.
          </p>

          {authError && (
            <div className="error-message auth-error" role="alert">
              {authError}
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
          <label className="auth-field">
            Email
            <input
              type="email"
              value={loginEmail}
              onChange={(event) => setLoginEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="username"
              required
            />
          </label>

          <label className="auth-field">
            Password
            <input
              type="password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              placeholder="Masukkan password"
              autoComplete="current-password"
              required
            />
          </label>

          <button className="auth-submit" type="submit" disabled={authSaving}>
            {authSaving ? 'Memproses...' : 'Masuk'}
          </button>
          <p className="auth-footnote">
            Jika belum memiliki akses, hubungi administrator APG StockTrack.
          </p>
          </>
          )}
        </form>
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

      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="breadcrumb">Menu / {activePage}</p>
            <h1>{activePage}</h1>
          </div>

          <button className="refresh-button" onClick={refreshData}>
            ↻ Refresh Data
          </button>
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
                <span>Nama event</span>
                <strong>
                  {selectedHistoryTransaction.event_name ||
                    selectedHistoryTransaction.transaction_code}
                </strong>
              </div>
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

            <h3 className="transaction-items-heading">Barang dalam event</h3>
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