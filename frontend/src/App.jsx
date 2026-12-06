import { useEffect, useMemo, useState } from 'react'
import AuthDialog from './AuthDialog.jsx'
import { apiRequest, clearAuthTokens } from './api.js'

const today = new Date()
const localDate = (date) => {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return adjusted.toISOString().slice(0, 10)
}
const tomorrow = new Date(today)
tomorrow.setDate(today.getDate() + 1)

function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  const paths = {
    train: <><rect x="5" y="3" width="14" height="15" rx="4" /><path d="M8 21l2-3m6 3-2-3M5 13h14M8 7h.01M16 7h.01M8 16h.01M16 16h.01" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    swap: <><path d="m7 7 3-3 3 3M10 4v13m7 0-3 3-3-3m3 3V7" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m18 6-12 12M6 6l12 12" />,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  }
  return <svg {...common}>{paths[name]}</svg>
}

function App() {
  const [from, setFrom] = useState('New Delhi')
  const [to, setTo] = useState('Mumbai Central')
  const [date, setDate] = useState(localDate(tomorrow))
  const [travelClass, setTravelClass] = useState('All classes')
  const [stations, setStations] = useState([])
  const [trains, setTrains] = useState([])
  const [searched, setSearched] = useState(false)
  const [loadingTrains, setLoadingTrains] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [formError, setFormError] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [sortBy, setSortBy] = useState('departure')
  const [user, setUser] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [pendingBookings, setPendingBookings] = useState(false)
  const [showMyBookings, setShowMyBookings] = useState(false)
  const [bookings, setBookings] = useState([])
  const [loadingBookings, setLoadingBookings] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [selectedJourney, setSelectedJourney] = useState(null)
  const [passengerName, setPassengerName] = useState('')
  const [booking, setBooking] = useState(null)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingErrorMessage, setBookingErrorMessage] = useState('')

  const loadTrains = async (searchFrom = from, searchTo = to, searchDate = date, selectedClass = travelClass) => {
    setLoadingTrains(true)
    setSearchError('')
    setSearched(true)
    const query = new URLSearchParams({ from: searchFrom.trim(), to: searchTo.trim(), date: searchDate })
    if (selectedClass !== 'All classes') query.set('class', selectedClass)
    try {
      const results = await apiRequest(`/trains/search/?${query.toString()}`)
      setTrains(results)
    } catch (error) {
      setTrains([])
      setSearchError(error.message)
    } finally {
      setLoadingTrains(false)
    }
  }

  const loadBookings = async () => {
    setLoadingBookings(true)
    setBookingError('')
    try {
      setBookings(await apiRequest('/bookings/'))
    } catch (error) {
      setBookingError(error.message)
    } finally {
      setLoadingBookings(false)
    }
  }

  useEffect(() => {
    apiRequest('/stations/').then(setStations).catch(() => setStations([]))
    loadTrains('New Delhi', 'Mumbai Central', localDate(tomorrow), 'All classes')
    if (sessionStorage.getItem('accessToken')) {
      apiRequest('/auth/me/')
        .then((profile) => setUser({ ...profile, full_name: `${profile.first_name} ${profile.last_name}`.trim() || profile.username }))
        .catch(() => clearAuthTokens())
    }
  }, [])

  const matchingTrains = useMemo(() => {
    let matches = trains.map((train) => ({
      ...train,
      classes: train.classes.filter((item) => travelClass === 'All classes' || item.code === travelClass),
    })).filter((train) => train.classes.length > 0)
    if (availableOnly) matches = matches.filter((train) => train.classes.some((item) => item.seats > 0))
    return [...matches].sort((a, b) => sortBy === 'duration'
      ? a.duration_minutes - b.duration_minutes
      : a.depart.localeCompare(b.depart))
  }, [trains, travelClass, availableOnly, sortBy])

  const runSearch = async (event) => {
    event.preventDefault()
    if (!from.trim() || !to.trim()) {
      setFormError('Choose both your departure and destination stations.')
      return
    }
    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      setFormError('Departure and destination stations must be different.')
      return
    }
    if (!date) {
      setFormError('Choose a journey date.')
      return
    }
    setFormError('')
    await loadTrains()
    document.getElementById('train-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const chooseRoute = (nextFrom, nextTo) => {
    setFrom(nextFrom)
    setTo(nextTo)
    setShowMyBookings(false)
    loadTrains(nextFrom, nextTo, date, travelClass)
  }

  const swapStations = () => {
    setFrom(to)
    setTo(from)
  }

  const openBooking = (train, coach) => {
    setSelectedJourney({ train, coach })
    setPassengerName('')
    setBooking(null)
    setBookingErrorMessage('')
    if (!user) setAuthOpen(true)
  }

  const confirmBooking = async (event) => {
    event.preventDefault()
    if (!selectedJourney || !passengerName.trim()) return
    setBookingLoading(true)
    setBookingErrorMessage('')
    try {
      const saved = await apiRequest('/bookings/', {
        method: 'POST',
        body: JSON.stringify({
          availability_id: selectedJourney.coach.id,
          passenger_name: passengerName.trim(),
        }),
      })
      setBooking(saved)
      await loadTrains()
      if (showMyBookings) await loadBookings()
    } catch (error) {
      setBookingErrorMessage(error.message)
    } finally {
      setBookingLoading(false)
    }
  }

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser)
    setAuthOpen(false)
    if (pendingBookings) {
      setPendingBookings(false)
      setShowMyBookings(true)
      loadBookings()
    }
  }

  const openBookings = () => {
    if (!user) {
      setPendingBookings(true)
      setAuthOpen(true)
      return
    }
    setShowMyBookings((current) => !current)
    setBookingError('')
    loadBookings()
  }

  const signOut = () => {
    clearAuthTokens()
    setUser(null)
    setBookings([])
    setShowMyBookings(false)
  }

  const cancelBooking = async (bookingId) => {
    setBookingError('')
    try {
      const cancelled = await apiRequest(`/bookings/${bookingId}/`, { method: 'DELETE' })
      setBookings((current) => current.map((item) => item.id === bookingId ? cancelled : item))
      await loadTrains()
    } catch (error) {
      setBookingError(error.message)
    }
  }

  const dateLabel = date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''

  return (
    <div className="app-shell">
      <div className="topline">
        <div className="topline-inner">
          <span>RAIL YATRA · A RAILWAY BOOKING CONCEPT</span>
          <span className="topline-right"><Icon name="shield" size={14} /> Sample schedules &amp; fares <span className="topline-divider">|</span> Demo experience</span>
        </div>
      </div>
      <header className="site-header">
        <a className="brand" href="#home" aria-label="Railway home">
          <span className="brand-mark"><Icon name="train" size={27} /></span>
          <span className="brand-copy"><strong> रेल<span>यात्रा</span></strong><small>RAILWAY RESERVATIONS</small></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-active" href="#book">Book tickets</a>
          <button type="button" onClick={openBookings}>My bookings</button>
          <a href="#popular">Popular routes</a>
          <a href="#help">About this demo</a>
        </nav>
        <button className="mobile-bookings" type="button" aria-label="My bookings" onClick={openBookings}><Icon name="train" size={18} /></button>
        <button className="guest-badge" type="button" onClick={() => user ? signOut() : setAuthOpen(true)}>
          <span />{user ? `${user.first_name || user.username} · Sign out` : 'Sign in'}
        </button>
      </header>

      <main id="home">
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> YOUR JOURNEY, MADE SIMPLE</div>
              <h1>Every journey<br />starts <span>somewhere.</span></h1>
              <p>Find your train, pick your seat, and let the good times roll. Your next great Indian railway journey is just a few clicks away.</p>
              <div className="hero-points">
                <span><Icon name="check" size={16} /> Easy to explore</span>
                <span><Icon name="check" size={16} /> Clear fare options</span>
                <span><Icon name="check" size={16} /> Plan with confidence</span>
              </div>
            </div>
            <div className="journey-art" aria-hidden="true">
              <div className="art-sun" />
              <div className="art-cloud cloud-one" />
              <div className="art-cloud cloud-two" />
              <div className="art-hill hill-back" />
              <div className="art-hill hill-front" />
              <div className="art-track"><i /><i /><i /><i /><i /><i /><i /></div>
              <div className="art-train"><div className="train-window" /><div className="train-window" /><div className="train-window" /><span className="train-light" /><span className="train-wheel wheel-one" /><span className="train-wheel wheel-two" /><span className="train-wheel wheel-three" /></div>
              <div className="art-route"><span>THE JOURNEY IS YOURS</span><strong>Go a little further.</strong></div>
            </div>
          </div>
        </section>

        <div className="content-wrap">
          <section className="booking-card" id="book" aria-label="Search trains">
            <div className="booking-heading">
              <div><span className="section-icon"><Icon name="train" size={19} /></span><div><h2>Plan your journey</h2><p>Where would you like to go?</p></div></div>
              <span className="demo-badge"><span /> DEMO EXPERIENCE</span>
            </div>
            <form onSubmit={runSearch}>
              <div className="search-fields">
                <label className="field station-field">
                  <span className="field-label">FROM</span>
                  <span className="field-control"><Icon name="pin" size={19} /><input list="station-list" value={from} onChange={(event) => setFrom(event.target.value)} placeholder="Departure station" aria-label="Departure station" /></span>
                </label>
                <button className="swap-button" type="button" onClick={swapStations} aria-label="Swap departure and destination"><Icon name="swap" size={18} /></button>
                <label className="field station-field">
                  <span className="field-label">TO</span>
                  <span className="field-control"><Icon name="pin" size={19} /><input list="station-list" value={to} onChange={(event) => setTo(event.target.value)} placeholder="Arrival station" aria-label="Arrival station" /></span>
                </label>
                <datalist id="station-list">{stations.map((station) => <option value={station} key={station} />)}</datalist>
                <label className="field date-field">
                  <span className="field-label">JOURNEY DATE</span>
                  <span className="field-control"><Icon name="calendar" size={18} /><input type="date" min={localDate(today)} value={date} onChange={(event) => setDate(event.target.value)} aria-label="Journey date" /></span>
                </label>
                <label className="field class-field">
                  <span className="field-label">CLASS</span>
                  <span className="field-control"><select value={travelClass} onChange={(event) => setTravelClass(event.target.value)} aria-label="Travel class"><option>All classes</option><option value="1A">AC First Class (1A)</option><option value="2A">AC 2 Tier (2A)</option><option value="3A">AC 3 Tier (3A)</option><option value="SL">Sleeper (SL)</option><option value="CC">AC Chair Car (CC)</option></select></span>
                </label>
                <button className="search-button" type="submit" disabled={loadingTrains}><Icon name="search" size={19} /> {loadingTrains ? 'Searching…' : 'Search trains'}</button>
              </div>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <div className="booking-options">
                <span className="option-label">QUICK SELECT</span>
                <button type="button" onClick={() => chooseRoute('New Delhi', 'Mumbai Central')}>New Delhi <Icon name="arrow" size={13} /> Mumbai</button>
                <button type="button" onClick={() => chooseRoute('New Delhi', 'Howrah Junction')}>New Delhi <Icon name="arrow" size={13} /> Howrah</button>
                <button type="button" onClick={() => chooseRoute('New Delhi', 'Chennai Central')}>New Delhi <Icon name="arrow" size={13} /> Chennai</button>
              </div>
            </form>
          </section>

          <section className="trust-strip" aria-label="Booking benefits">
            <div><span className="trust-icon trust-green"><Icon name="shield" size={19} /></span><span><strong>Account-backed bookings</strong><small>Review your reservations any time</small></span></div>
            <div><span className="trust-icon trust-blue"><Icon name="check" size={19} /></span><span><strong>Instant confirmation</strong><small>Availability is saved to your account</small></span></div>
            <div><span className="trust-icon trust-orange"><Icon name="clock" size={19} /></span><span><strong>Easy cancellation</strong><small>Cancel demo bookings online</small></span></div>
            <div className="trust-note">Sample data · No real tickets <span>✦</span></div>
          </section>

          {showMyBookings && <section className="my-bookings-section" id="my-bookings">
            <div className="bookings-heading"><div><span className="results-kicker">YOUR ACCOUNT</span><h2>My bookings</h2></div><button type="button" className="text-button" onClick={() => setShowMyBookings(false)}>Back to trains</button></div>
            {bookingError && <p className="form-error" role="alert">{bookingError}</p>}
            {loadingBookings ? <p className="loading-message">Loading your bookings…</p> : bookings.length ? <div className="booking-history">{bookings.map((item) => <article className="history-card" key={item.id}>
              <div className="history-main"><span className={`status-pill status-${item.status}`}>{item.status}</span><strong>{item.origin} <Icon name="arrow" size={14} /> {item.destination}</strong><small>{item.train_name} · {item.train_number} · {item.journey_date}</small></div>
              <div className="history-details"><span>DEMO PNR <strong>{item.pnr}</strong></span><span>{item.class_code} · {item.passenger_name}</span><strong>₹{Number(item.fare).toLocaleString('en-IN')}</strong>
                {item.status === 'confirmed' && <button type="button" className="cancel-button" onClick={() => cancelBooking(item.id)}>Cancel</button>}
              </div>
            </article>)}</div> : <div className="empty-results"><span className="empty-icon"><Icon name="train" size={27} /></span><h3>No bookings yet</h3><p>When you make a demo reservation, it will show up here.</p></div>}
          </section>}

          {!showMyBookings && searched && <section className="results-section" id="train-results">
            <div className="results-topline">
              <div><span className="results-kicker">YOUR OPTIONS</span><h2>Trains from <span>{from || '—'}</span> to <span>{to || '—'}</span></h2><p>{dateLabel} <span className="meta-dot">·</span> {loadingTrains ? 'Searching…' : `${matchingTrains.length} ${matchingTrains.length === 1 ? 'train' : 'trains'} found`}</p></div>
              <div className="results-controls">
                <label className="availability-toggle"><input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} /><span className="toggle-track" /><span>Available only</span></label>
                <label className="sort-control">Sort by <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="departure">Departure</option><option value="duration">Duration</option></select></label>
              </div>
            </div>

            {searchError ? <div className="api-error" role="alert"><p>{searchError}</p><small>Check that the Django server is running and sample data has been loaded.</small><button type="button" className="book-button" onClick={() => loadTrains()}>Try again</button></div>
              : loadingTrains ? <p className="loading-message">Looking up trains and seat availability…</p>
                : matchingTrains.length ? <div className="train-list">{matchingTrains.map((train) => <article className="train-card" key={train.number}>
                  <div className="train-card-top">
                    <div className="train-name-wrap"><span className="train-number">{train.number}</span><div><h3>{train.name}</h3><span className="train-meta">{train.number} <span>·</span> {train.days}</span></div></div>
                    <span className="rating"><Icon name="star" size={14} /> {train.rating}</span>
                  </div>
                  <div className="journey-timeline">
                    <div className="station-time"><strong>{train.depart}</strong><span>{train.from}</span></div>
                    <div className="duration-line"><span /><small><Icon name="clock" size={13} /> {train.duration}</small><span /></div>
                    <div className="station-time station-arrival"><strong>{train.arrive}<sup>+1</sup></strong><span>{train.to}</span></div>
                  </div>
                  <div className="class-list">{train.classes.map((coach) => <div className="class-option" key={coach.code}>
                    <div className="class-info"><strong>{coach.code}</strong><span>{coach.label}</span></div><div className="class-availability"><span className="seat-status">{coach.seats ? `${coach.seats} seats available` : 'Sold out'}</span><strong>₹{Number(coach.fare).toLocaleString('en-IN')}<small> per person</small></strong></div><button type="button" className="book-button" disabled={!coach.seats} onClick={() => openBooking(train, coach)}>{coach.seats ? <>Book <Icon name="arrow" size={15} /></> : 'Sold out'}</button>
                  </div>)}</div>
                </article>)}</div> : <div className="empty-results"><span className="empty-icon"><Icon name="train" size={27} /></span><h3>No trains found for this route</h3><p>Try a popular route, choose another date, or check the station names.</p></div>}
            <p className="demo-disclaimer"><Icon name="shield" size={14} /> Sample schedules, fares and seat counts only. Reservations and demo PNRs are not valid for travel; no payment is processed.</p>
          </section>}

          <section className="popular-section" id="popular">
            <div className="popular-heading"><div><span className="results-kicker">A LITTLE INSPIRATION</span><h2>Popular journeys</h2></div><span>Where will you go next?</span></div>
            <div className="popular-grid">
              <button type="button" className="route-card route-mumbai" onClick={() => chooseRoute('New Delhi', 'Mumbai Central')}><span className="route-scenery">मुंबई</span><span className="route-card-info"><strong>New Delhi <Icon name="arrow" size={14} /> Mumbai</strong><small>Compare sample trains</small></span></button>
              <button type="button" className="route-card route-kolkata" onClick={() => chooseRoute('New Delhi', 'Howrah Junction')}><span className="route-scenery">কলকাতা</span><span className="route-card-info"><strong>New Delhi <Icon name="arrow" size={14} /> Kolkata</strong><small>Compare sample trains</small></span></button>
              <button type="button" className="route-card route-chennai" onClick={() => chooseRoute('New Delhi', 'Chennai Central')}><span className="route-scenery">சென்னை</span><span className="route-card-info"><strong>New Delhi <Icon name="arrow" size={14} /> Chennai</strong><small>Compare sample trains</small></span></button>
            </div>
          </section>
        </div>
      </main>

      <footer id="help"><div className="footer-inner"><a className="brand footer-brand" href="#home"><span className="brand-mark"><Icon name="train" size={22} /></span><span className="brand-copy"><strong> रेल<span>यात्रा</span></strong><small>RAILWAY RESERVATIONS</small></span></a><p>A simpler way to plan the journey ahead.</p><span className="footer-note">Demo experience · Not affiliated with Indian Railways</span></div></footer>

      {authOpen && <AuthDialog onClose={() => { setAuthOpen(false); setPendingBookings(false) }} onSuccess={handleAuthSuccess} />}
      {selectedJourney && user && !authOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedJourney(null) }}>
        <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <button type="button" className="modal-close" aria-label="Close booking dialog" onClick={() => setSelectedJourney(null)}><Icon name="close" size={20} /></button>
          {booking ? <div className="confirmation">
            <span className="confirmation-icon"><Icon name="check" size={29} /></span><span className="results-kicker">RESERVATION SAVED</span><h2 id="modal-title">Your journey is taking shape.</h2><p>Your demo reservation for <strong>{booking.passenger_name}</strong> is saved to My bookings. It is not a valid railway ticket and no payment was taken.</p><div className="pnr-box"><small>DEMO PNR</small><strong>{booking.pnr}</strong></div><button type="button" className="search-button modal-done" onClick={() => setSelectedJourney(null)}>Done</button>
          </div> : <form onSubmit={confirmBooking}>
            <span className="results-kicker">ONE LAST THING</span><h2 id="modal-title">Your journey awaits.</h2><p className="modal-subtitle">Review your selection and add a passenger name to save a demo reservation.</p>
            <div className="modal-trip"><div><span>{selectedJourney.train.depart}</span><strong>{selectedJourney.train.from}</strong></div><Icon name="arrow" size={18} /><div><span>{selectedJourney.train.arrive}</span><strong>{selectedJourney.train.to}</strong></div></div>
            <div className="modal-train"><span>{selectedJourney.train.name} · {selectedJourney.train.number}</span><strong>{selectedJourney.coach.code} · ₹{Number(selectedJourney.coach.fare).toLocaleString('en-IN')}</strong></div>
            <label className="passenger-input" htmlFor="passenger-name">Passenger name<input autoFocus id="passenger-name" value={passengerName} onChange={(event) => setPassengerName(event.target.value)} placeholder="Enter passenger name" maxLength={120} required /></label>
            {bookingErrorMessage && <p className="form-error" role="alert">{bookingErrorMessage}</p>}
            <button type="submit" className="search-button modal-submit" disabled={bookingLoading}>{bookingLoading ? 'Saving reservation…' : <>Save demo reservation <Icon name="arrow" size={17} /></>}</button>
            <p className="modal-disclaimer"><Icon name="shield" size={14} /> No payment details needed. Not a real IRCTC ticket.</p>
          </form>}
        </section>
      </div>}
    </div>
  )
}

export default App
