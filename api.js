// ═══════════════════════════════════════════════════
//   ECORIDE — WITH PERSISTENT ACTIVE RIDE
// ═══════════════════════════════════════════════════

const API_BASE = 'http://localhost:5139';

let currentRole = 'passenger';
let currentUser = null;
let pollInterval = null;
let currentAcceptedRide = null;

// ─────────────────────────────────────────
//   HELPERS
// ─────────────────────────────────────────

async function apiFetch(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' },
    };
    if (body) options.body = JSON.stringify(body);

    const response = await fetch(`${API_BASE}${endpoint}`, options);
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Request failed');
    }
    return response.json();
}

function showMessage(msg, isError = false) {
    let msgDiv = document.getElementById('tempMessage');
    if (!msgDiv) {
        msgDiv = document.createElement('div');
        msgDiv.id = 'tempMessage';
        msgDiv.style.cssText = `
            position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
            padding: 12px 24px; border-radius: 8px; z-index: 10000;
            font-weight: bold; text-align: center; min-width: 200px;
        `;
        document.body.appendChild(msgDiv);
    }
    msgDiv.textContent = msg;
    msgDiv.style.background = isError ? '#f85149' : '#22c55e';
    msgDiv.style.color = isError ? '#fff' : '#000';
    msgDiv.style.display = 'block';
    setTimeout(() => { msgDiv.style.display = 'none'; }, 3000);
}

function saveUserToStorage() {
    if (currentUser) {
        localStorage.setItem('ecoride_user', JSON.stringify(currentUser));
        localStorage.setItem('ecoride_role', currentRole);
    }
}

function loadUserFromStorage() {
    const savedUser = localStorage.getItem('ecoride_user');
    const savedRole = localStorage.getItem('ecoride_role');
    if (savedUser && savedRole) {
        currentUser = JSON.parse(savedUser);
        currentRole = savedRole;
        return true;
    }
    return false;
}

function clearUserStorage() {
    localStorage.removeItem('ecoride_user');
    localStorage.removeItem('ecoride_role');
    localStorage.removeItem('ecoride_active_ride');
}

function saveActiveRideToStorage() {
    if (currentAcceptedRide) {
        localStorage.setItem('ecoride_active_ride', JSON.stringify(currentAcceptedRide));
    } else {
        localStorage.removeItem('ecoride_active_ride');
    }
}

function loadActiveRideFromStorage() {
    const savedRide = localStorage.getItem('ecoride_active_ride');
    if (savedRide) {
        currentAcceptedRide = JSON.parse(savedRide);
        return true;
    }
    return false;
}

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
}

function logout() {
    clearUserStorage();
    if (pollInterval) clearInterval(pollInterval);
    currentUser = null;
    currentAcceptedRide = null;
    showScreen('landing');
}

// ─────────────────────────────────────────
//   AUTHENTICATION
// ─────────────────────────────────────────

async function handleLogin() {
    const email = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value.trim();

    if (!email || !password) {
        showMessage('Please enter email and password', true);
        return;
    }

    try {
        const result = await apiFetch('/api/users/login', 'POST', { email, password });

        if (result.user.role !== currentRole) {
            showMessage(`This account is a ${result.user.role}, not a ${currentRole}`, true);
            return;
        }

        currentUser = result.user;
        saveUserToStorage();
        showMessage(`Welcome ${currentUser.name}!`);

        await loadLocations();
        initializeApp();

    } catch (error) {
        showMessage(error.message, true);
    }
}

async function handleRegister() {
    const name = document.getElementById('regName')?.value.trim();
    const phone = document.getElementById('regPhone')?.value.trim();
    const email = document.getElementById('regEmail')?.value.trim();
    const password = document.getElementById('regPass')?.value.trim();
    const role = document.getElementById('regRole')?.value;

    if (!name || !phone || !email || !password) {
        showMessage('Please fill all fields', true);
        return;
    }

    if (password.length < 4) {
        showMessage('Password must be at least 4 characters', true);
        return;
    }

    try {
        const result = await apiFetch('/api/users/register', 'POST', { name, phone, email, password, role });

        currentUser = result.user;
        currentRole = result.user.role;
        saveUserToStorage();
        showMessage('Account created successfully!');

        closeRegisterModal();
        await loadLocations();
        initializeApp();

    } catch (error) {
        showMessage(error.message, true);
    }
}

// ─────────────────────────────────────────
//   LOCATIONS
// ─────────────────────────────────────────

async function loadLocations() {
    try {
        const locations = await apiFetch('/api/locations');
        const pickupSelect = document.getElementById('pickupSelect');
        const dropoffSelect = document.getElementById('dropoffSelect');

        if (pickupSelect) {
            pickupSelect.innerHTML = locations.map(loc => `<option value="${loc}">${loc}</option>`).join('');
        }

        if (dropoffSelect) {
            dropoffSelect.innerHTML = '<option value="">-- Select destination --</option>' +
                locations.map(loc => `<option value="${loc}">${loc}</option>`).join('');
        }
    } catch (error) {
        console.error('Error loading locations:', error);
    }
}

// ─────────────────────────────────────────
//   PASSENGER FUNCTIONS
// ─────────────────────────────────────────

async function bookRide() {
    if (!currentUser) {
        showMessage('Please login first', true);
        return;
    }

    const pickup = document.getElementById('pickupSelect')?.value;
    const dropoff = document.getElementById('dropoffSelect')?.value;

    if (!pickup || !dropoff || pickup === dropoff) {
        showMessage('Please select valid pickup and dropoff', true);
        return;
    }

    const btn = document.getElementById('bookRideBtn');
    const originalText = btn.textContent;
    btn.textContent = 'Booking...';
    btn.disabled = true;

    try {
        const ride = await apiFetch('/api/rides/request', 'POST', {
            pickup, dropoff, userId: currentUser.id
        });

        showMessage(`Ride booked! Fare: ₱${ride.fare}`);
        await loadRideHistory();

    } catch (error) {
        showMessage(error.message, true);
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
}

async function loadRideHistory() {
    if (!currentUser) return;

    try {
        const rides = await apiFetch(`/api/rides/history/${currentUser.id}`);
        const container = document.getElementById('historyContainer');

        if (!container) return;

        if (rides.length === 0) {
            container.innerHTML = '<div style="text-align: center; padding: 20px; color: #7d8590;">No rides yet</div>';
        } else {
            container.innerHTML = rides.map(ride => `
                <div class="ride-row">
                    <div class="ride-ico">⚡</div>
                    <div class="ride-info">
                        <h4>${ride.pickup} → ${ride.dropoff}</h4>
                        <p>${new Date(ride.requestedAt).toLocaleString()}</p>
                    </div>
                    <div style="text-align: right;">
                        <div class="ride-price">₱${ride.fare}</div>
                        <span class="badge ${ride.status === 'Completed' ? 'badge-green' : 'badge-yellow'}">${ride.status}</span>
                    </div>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading history:', error);
    }
}

// ─────────────────────────────────────────
//   RIDER FUNCTIONS - WITH PERSISTENT STORAGE
// ─────────────────────────────────────────

async function loadPendingRides() {
    if (!currentUser || currentRole !== 'rider') return;

    try {
        const rides = await apiFetch('/api/rides/pending');
        const container = document.getElementById('pendingRidesContainer');

        if (!container) return;

        if (rides.length === 0) {
            container.innerHTML = '<div class="card" style="text-align: center; color: #7d8590;">No available rides</div>';
            return;
        }

        container.innerHTML = rides.map(ride => `
            <div class="card" style="border-color: rgba(34,197,94,0.3); margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 12px;">
                    <div style="color: #22c55e; font-weight: bold;">⚡ Ride Request</div>
                    <div style="font-size: 20px; font-weight: bold; color: #22c55e;">₱${ride.fare}</div>
                </div>
                <div style="margin-bottom: 12px;">
                    <div><strong>Pickup:</strong> ${ride.pickup}</div>
                    <div><strong>Dropoff:</strong> ${ride.dropoff}</div>
                </div>
                <button class="btn-green" style="width: 100%;" onclick="acceptRide(${ride.id}, '${ride.pickup.replace(/'/g, "\\'")}', '${ride.dropoff.replace(/'/g, "\\'")}', ${ride.fare})">✓ Accept Ride</button>
            </div>
        `).join('');

    } catch (error) {
        console.error('Error loading pending rides:', error);
    }
}

async function acceptRide(rideId, pickup, dropoff, fare) {
    try {
        // Accept the ride via API
        await apiFetch(`/api/rides/accept/${rideId}`, 'POST');
        showMessage('Ride accepted!');

        // Store the accepted ride
        currentAcceptedRide = { rideId, pickup, dropoff, fare };
        saveActiveRideToStorage();  // Save to localStorage

        // Update the Active Ride tab
        updateActiveRideTab();

        // Switch to Active Ride tab automatically
        rTab('active');

        // Refresh earnings
        await loadRiderEarnings();

    } catch (error) {
        showMessage(error.message, true);
    }
}

function updateActiveRideTab() {
    const container = document.getElementById('activeRideCard');

    if (!container) return;

    if (!currentAcceptedRide) {
        container.innerHTML = `
            <div class="card" style="text-align: center; color: #7d8590;">
                No active ride. Accept a ride first.
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="card" style="border: 2px solid #22c55e;">
            <div style="color: #22c55e; font-weight: bold; margin-bottom: 12px; font-size: 16px;">🚗 Ride in Progress</div>
            <div style="margin-bottom: 10px;"><strong>📍 Pickup:</strong> ${currentAcceptedRide.pickup}</div>
            <div style="margin-bottom: 10px;"><strong>🏁 Dropoff:</strong> ${currentAcceptedRide.dropoff}</div>
            <div style="margin-bottom: 10px;"><strong>💰 Fare:</strong> ₱${currentAcceptedRide.fare}</div>
            <div style="margin-bottom: 15px;"><strong>🆔 Ride #:</strong> ${currentAcceptedRide.rideId}</div>
            <button class="btn-green" id="completeRideBtn" style="width: 100%;">✓ Complete Ride</button>
        </div>
    `;

    // Attach complete button event
    const completeBtn = document.getElementById('completeRideBtn');
    if (completeBtn) {
        // Remove any existing listeners
        const newBtn = completeBtn.cloneNode(true);
        completeBtn.parentNode.replaceChild(newBtn, completeBtn);
        newBtn.onclick = () => completeRide();
    }
}

async function completeRide() {
    if (!currentAcceptedRide) return;

    try {
        await apiFetch(`/api/rides/complete/${currentAcceptedRide.rideId}`, 'POST');
        showMessage('Ride completed! 🎉');

        // Clear the accepted ride
        currentAcceptedRide = null;
        saveActiveRideToStorage();  // Clear from localStorage

        // Update the Active Ride tab
        updateActiveRideTab();

        // Refresh pending rides
        await loadPendingRides();

        // Refresh earnings
        await loadRiderEarnings();

        // Switch to Accept tab
        rTab('accept');

    } catch (error) {
        showMessage(error.message, true);
    }
}

async function loadRiderEarnings() {
    if (!currentUser || currentRole !== 'rider') return;

    try {
        const allRides = await apiFetch('/api/rides/all');
        const myCompletedRides = allRides.filter(r => r.Status === 'Completed');

        const today = new Date().toDateString();
        const todayRides = myCompletedRides.filter(r => new Date(r.requestedAt).toDateString() === today);
        const todayEarnings = todayRides.reduce((sum, r) => sum + r.fare, 0);

        const weeklyElem = document.getElementById('weeklyEarnings');
        const tripsElem = document.getElementById('weeklyTrips');
        const recentContainer = document.getElementById('recentTripsContainer');

        const weeklyTotal = myCompletedRides.reduce((sum, r) => sum + r.fare, 0);
        if (weeklyElem) weeklyElem.textContent = `₱${weeklyTotal}`;
        if (tripsElem) tripsElem.textContent = `${myCompletedRides.length} trips completed`;

        if (recentContainer) {
            const recentTrips = myCompletedRides.slice(-5).reverse();
            if (recentTrips.length === 0) {
                recentContainer.innerHTML = '<div style="text-align: center; color: #7d8590; padding: 20px;">No completed rides yet</div>';
            } else {
                recentContainer.innerHTML = recentTrips.map(ride => `
                    <div class="ride-row">
                        <div class="ride-ico">⚡</div>
                        <div class="ride-info">
                            <h4>${ride.pickup} → ${ride.dropoff}</h4>
                            <p>${new Date(ride.requestedAt).toLocaleString()}</p>
                        </div>
                        <div class="ride-price">₱${ride.fare}</div>
                    </div>
                `).join('');
            }
        }

    } catch (error) {
        console.error('Error loading rider earnings:', error);
    }
}

// ─────────────────────────────────────────
//   ADMIN FUNCTIONS
// ─────────────────────────────────────────

async function loadAdminDashboard() {
    if (!currentUser || currentRole !== 'admin') return;

    try {
        const [rides, users] = await Promise.all([
            apiFetch('/api/rides/all'),
            apiFetch('/api/users/all')
        ]);

        const totalRevenue = rides.reduce((sum, r) => sum + r.fare, 0);
        const liveRides = rides.filter(r => r.status === 'Pending' || r.status === 'Accepted');

        document.getElementById('totalRides').textContent = rides.length;
        document.getElementById('totalRevenue').textContent = `₱${totalRevenue}`;
        document.getElementById('totalPassengers').textContent = users.filter(u => u.role === 'passenger').length;
        document.getElementById('totalRiders').textContent = users.filter(u => u.role === 'rider').length;
        document.getElementById('liveRidesBadge').textContent = `● ${liveRides.length} Active`;

        const liveTable = document.getElementById('liveRidesTable');
        if (liveTable) {
            if (liveRides.length === 0) {
                liveTable.innerHTML = `<tr><th>Ride ID</th><th>Pickup</th><th>Dropoff</th><th>Fare</th><th>Status</th></tr>
                    <tr><td colspan="5" style="text-align:center;color:var(--muted)">No active rides</td></tr>`;
            } else {
                liveTable.innerHTML = `<tr><th>Ride ID</th><th>Pickup</th><th>Dropoff</th><th>Fare</th><th>Status</th></tr>
                    ${liveRides.map(r => `<tr>
                        <td>#${r.id}</td>
                        <td>${r.pickup}</td>
                        <td>${r.dropoff}</td>
                        <td>₱${r.fare}</td>
                        <td><span class="badge ${r.status === 'Pending' ? 'badge-yellow' : 'badge-blue'}">${r.status}</span></td>
                    </tr>`).join('')}`;
            }
        }

        const usersTable = document.getElementById('usersTable');
        if (usersTable) {
            usersTable.innerHTML = `<tr><th>Name</th><th>Role</th><th>Status</th></tr>
                ${users.map(u => `<tr>
                    <td style="font-weight:700">${u.name}</td>
                    <td>${u.role}</td>
                    <td><span class="badge ${u.isVerified ? 'badge-green' : 'badge-yellow'}">${u.isVerified ? 'Verified' : 'Pending'}</span></td>
                </tr>`).join('')}`;
        }

    } catch (error) {
        console.error('Error loading admin dashboard:', error);
    }
}

// ─────────────────────────────────────────
//   UI INITIALIZATION
// ─────────────────────────────────────────

function initializeApp() {
    if (!currentUser) return;

    document.getElementById('appBadge').textContent =
        currentRole === 'passenger' ? 'Passenger' : currentRole === 'rider' ? 'Rider' : 'Admin';

    document.getElementById('passengerView').classList.remove('active');
    document.getElementById('riderView').classList.remove('active');
    document.getElementById('adminView').classList.remove('active');

    if (currentRole === 'passenger') {
        document.getElementById('passengerView').classList.add('active');
        document.getElementById('profName').textContent = currentUser.name;
        document.getElementById('profSub').textContent = `📞 ${currentUser.phone}`;
        document.querySelector('.welcome-avatar').textContent = currentUser.name[0].toUpperCase();
        loadRideHistory();

    } else if (currentRole === 'rider') {
        document.getElementById('riderView').classList.add('active');
        document.getElementById('riderProfName').textContent = currentUser.name;

        // Load active ride from storage
        loadActiveRideFromStorage();
        updateActiveRideTab();

        if (pollInterval) clearInterval(pollInterval);
        loadPendingRides();
        loadRiderEarnings();

        // Poll only for pending rides and earnings, NOT for active ride
        pollInterval = setInterval(() => {
            loadPendingRides();
            loadRiderEarnings();
        }, 5000);

    } else if (currentRole === 'admin') {
        document.getElementById('adminView').classList.add('active');
        loadAdminDashboard();
        if (pollInterval) {
            clearInterval(pollInterval);
            pollInterval = setInterval(loadAdminDashboard, 5000);
        }
    }

    showScreen('app');
}

// ─────────────────────────────────────────
//   MODAL HANDLERS
// ─────────────────────────────────────────

function showRegisterModal() {
    let modal = document.getElementById('registerModal');
    if (modal) {
        modal.style.display = 'flex';
        return;
    }

    modal = document.createElement('div');
    modal.id = 'registerModal';
    modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.8);
        display: flex; align-items: center; justify-content: center; z-index: 9999;
    `;
    modal.innerHTML = `
        <div style="background: #1c2128; border-radius: 16px; padding: 24px; width: 90%; max-width: 360px;">
            <h3 style="margin-bottom: 20px;">Create Account</h3>
            <input class="form-input" id="regName" placeholder="Full Name" style="margin-bottom: 12px;">
            <input class="form-input" id="regPhone" placeholder="Phone Number" style="margin-bottom: 12px;">
            <input class="form-input" id="regEmail" placeholder="Email" style="margin-bottom: 12px;">
            <input class="form-input" id="regPass" type="password" placeholder="Password" style="margin-bottom: 12px;">
            <select id="regRole" class="form-input" style="margin-bottom: 20px;">
                <option value="passenger">Passenger</option>
                <option value="rider">Rider</option>
            </select>
            <button class="btn-primary" id="registerSubmitBtn" style="width: 100%;">Register</button>
            <button class="btn-secondary" onclick="closeRegisterModal()" style="width: 100%; margin-top: 12px;">Cancel</button>
        </div>
    `;
    document.body.appendChild(modal);
    document.getElementById('registerSubmitBtn').onclick = handleRegister;
}

function closeRegisterModal() {
    const modal = document.getElementById('registerModal');
    if (modal) modal.remove();
}

// ─────────────────────────────────────────
//   TAB NAVIGATION
// ─────────────────────────────────────────

function pTab(tabName) {
    document.querySelectorAll('#passengerView .tab').forEach(t => t.classList.remove('on'));
    document.getElementById(`p-${tabName}`).classList.add('on');
    if (tabName === 'history') loadRideHistory();
}

function rTab(tabName) {
    // Update tabs
    document.querySelectorAll('#riderView .tab').forEach(t => t.classList.remove('on'));
    document.getElementById(`r-${tabName}`).classList.add('on');

    // Update bottom nav buttons
    const tabs = ['accept', 'active', 'earnings', 'profile'];
    const idx = tabs.indexOf(tabName);
    document.querySelectorAll('#riderView .bnav-item').forEach((btn, i) => {
        if (i === idx) btn.classList.add('on');
        else btn.classList.remove('on');
    });

    // Refresh data when switching tabs
    if (tabName === 'earnings') loadRiderEarnings();
    if (tabName === 'active') updateActiveRideTab();
}

function aTab(tabName) {
    document.querySelectorAll('#adminView .tab').forEach(t => t.classList.remove('on'));
    document.getElementById(`a-${tabName}`).classList.add('on');
    if (tabName === 'dash' || tabName === 'users') loadAdminDashboard();
}

// ─────────────────────────────────────────
//   EVENT LISTENERS
// ─────────────────────────────────────────

function setupEventListeners() {
    document.getElementById('useEcoRideBtn').onclick = () => showScreen('role-select');
    document.getElementById('backToLandingBtn').onclick = () => showScreen('landing');
    document.getElementById('backToRoleBtn').onclick = () => showScreen('role-select');

    document.querySelectorAll('.role-card').forEach(card => {
        card.onclick = () => {
            currentRole = card.dataset.role;
            document.getElementById('loginRoleBadge').textContent =
                currentRole === 'passenger' ? '🙋 Passenger' :
                    currentRole === 'rider' ? '⚡ Rider' : '🛡️ Admin';
            showScreen('login');
        };
    });

    document.getElementById('loginBtn').onclick = handleLogin;
    document.getElementById('registerLink').onclick = showRegisterModal;
    document.getElementById('signOutBtn').onclick = logout;
    document.getElementById('bookRideBtn').onclick = bookRide;

    document.querySelectorAll('#passengerView .bnav-item').forEach(btn => {
        btn.onclick = () => pTab(btn.dataset.tab);
    });
    document.querySelectorAll('#riderView .bnav-item').forEach(btn => {
        btn.onclick = () => rTab(btn.dataset.tab);
    });
    document.querySelectorAll('#adminView .bnav-item').forEach(btn => {
        btn.onclick = () => aTab(btn.dataset.tab);
    });

    const profileSignOut = document.getElementById('profileSignOut');
    if (profileSignOut) profileSignOut.onclick = logout;
    const riderProfileSignOut = document.getElementById('riderProfileSignOut');
    if (riderProfileSignOut) riderProfileSignOut.onclick = logout;
}

// ─────────────────────────────────────────
//   INITIALIZE
// ─────────────────────────────────────────

window.addEventListener('load', () => {
    setupEventListeners();

    if (loadUserFromStorage()) {
        initializeApp();
    } else {
        setTimeout(() => {
            document.getElementById('splash').classList.remove('active');
            document.getElementById('landing').classList.add('active');
        }, 2000);
    }
});

// Make functions global
window.acceptRide = acceptRide;
window.completeRide = completeRide;
window.closeRegisterModal = closeRegisterModal;