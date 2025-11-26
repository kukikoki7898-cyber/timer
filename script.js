console.log('Student Class Timer App Loaded');

// DOM Elements
const currentTimeEl = document.getElementById('currentTime');
function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}



function updateTime() {
    const now = new Date();
    if (currentTimeEl) currentTimeEl.textContent = now.toLocaleTimeString('ko-KR', { hour12: false });
    requestAnimationFrame(updateTime);
}

function playAlert() {
    if (!settings.enableAlert) return;

    if (settings.alertSoundData) {
        const audio = new Audio(settings.alertSoundData);
        audio.play().catch(e => console.log("Audio play failed:", e));
        alertPlayed = true;
    } else {
        // Default beep if enabled but no file
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
        alertPlayed = true;
    }
}

// Default Settings
const defaultSettings = {
    schoolUrl: '',
    classStartTime: '09:00',
    classDuration: 50,
    breakDuration: 10,
    lunchStartTime: '12:00',
    lunchDuration: 60,
    arrivalMessage: 'Good Morning! Prepare for class.',
    lunchMessage: 'Lunch Time! Enjoy your meal.',
    dismissalMessage: 'School is over. Have a great day!',
    enableAlert: false,
    alertSoundData: null,
    // Subjects is now an object with keys for each day, containing objects { name, message, prepMessage }
    subjects: {
        "Mon": Array(6).fill({ name: 'Period 1', message: '', prepMessage: '' }).map((_, i) => ({ name: `Period ${i + 1}`, message: '', prepMessage: '' })),
        "Tue": Array(6).fill({ name: 'Period 1', message: '', prepMessage: '' }).map((_, i) => ({ name: `Period ${i + 1}`, message: '', prepMessage: '' })),
        "Wed": Array(6).fill({ name: 'Period 1', message: '', prepMessage: '' }).map((_, i) => ({ name: `Period ${i + 1}`, message: '', prepMessage: '' })),
        "Thu": Array(6).fill({ name: 'Period 1', message: '', prepMessage: '' }).map((_, i) => ({ name: `Period ${i + 1}`, message: '', prepMessage: '' })),
        "Fri": Array(6).fill({ name: 'Period 1', message: '', prepMessage: '' }).map((_, i) => ({ name: `Period ${i + 1}`, message: '', prepMessage: '' }))
    }
};

// State
function loadSettings() {
    const saved = localStorage.getItem('classTimerSettings');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            // Merge with defaults to ensure new fields exist
            return { ...defaultSettings, ...parsed, subjects: { ...defaultSettings.subjects, ...parsed.subjects } };
        } catch (e) {
            console.error("Failed to parse settings", e);
            return defaultSettings;
        }
    }
    return defaultSettings;
}

let settings = loadSettings();
let schedule = [];
let alertPlayed = false;
let currentSettingsDay = 'Mon'; // For settings page tab

// Initialize
document.addEventListener('DOMContentLoaded', init);

function init() {
    updateTime();
    generateSchedule();

    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) {
        initSettingsPage();
    } else {
        // Main page loop
        setInterval(checkSchedule, 1000);
        checkSchedule(); // Initial check

        // Lunch Link Logic
        const lunchLink = document.getElementById('lunchLink');
        if (lunchLink) {
            if (settings.schoolUrl) {
                lunchLink.href = settings.schoolUrl;
            } else {
                lunchLink.href = "#";
                lunchLink.addEventListener('click', (e) => {
                    if (lunchLink.getAttribute('href') === '#') {
                        e.preventDefault();
                        alert("Please set the School URL in Settings first.");
                    }
                });
            }
            lunchLink.classList.remove('hidden');
        }

        // Fullscreen Toggle
        const fullscreenBtn = document.getElementById('fullscreenBtn');
        if (fullscreenBtn) {
            fullscreenBtn.addEventListener('click', () => {
                if (!document.fullscreenElement) {
                    document.documentElement.requestFullscreen().catch(e => {
                        console.log(`Error attempting to enable fullscreen: ${e.message}`);
                    });
                } else {
                    if (document.exitFullscreen) {
                        document.exitFullscreen();
                    }
                }
            });
        }
    }
}

function saveSettings(newSettings) {
    localStorage.setItem('classTimerSettings', JSON.stringify(newSettings));
    settings = newSettings;
    generateSchedule();
    alert('Settings Saved!');
}

function initSettingsPage() {
    // Sidebar Navigation Logic
    const navItems = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.settings-section');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = item.dataset.target;

            // Update Nav State
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Update Section Visibility
            sections.forEach(section => {
                section.classList.remove('active');
                if (section.id === targetId) {
                    section.classList.add('active');
                }
            });
        });
    });

    // Populate form
    const schoolUrlInput = document.getElementById('schoolUrl');
    if (schoolUrlInput) schoolUrlInput.value = settings.schoolUrl;

    document.getElementById('classStartTime').value = settings.classStartTime;
    document.getElementById('classDuration').value = settings.classDuration;
    document.getElementById('breakDuration').value = settings.breakDuration;
    document.getElementById('lunchStartTime').value = settings.lunchStartTime;
    document.getElementById('lunchDuration').value = settings.lunchDuration;

    document.getElementById('arrivalMessage').value = settings.arrivalMessage || defaultSettings.arrivalMessage;
    document.getElementById('lunchMessage').value = settings.lunchMessage || defaultSettings.lunchMessage;
    document.getElementById('dismissalMessage').value = settings.dismissalMessage || defaultSettings.dismissalMessage;

    // Audio Settings
    const enableAlertCheckbox = document.getElementById('enableAlert');
    if (enableAlertCheckbox) enableAlertCheckbox.checked = settings.enableAlert || false;

    const alertSoundInput = document.getElementById('alertSound');
    const fileStatus = document.getElementById('fileStatus');
    let tempAudioData = settings.alertSoundData; // Store existing or new data

    if (settings.alertSoundData && fileStatus) {
        fileStatus.textContent = "Custom sound loaded";
    }

    if (alertSoundInput) {
        alertSoundInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                if (file.size > 2 * 1024 * 1024) { // 2MB limit
                    alert("File is too large! Please use a file smaller than 2MB.");
                    e.target.value = ''; // Clear input
                    return;
                }
                const reader = new FileReader();
                reader.onload = function (event) {
                    tempAudioData = event.target.result;
                    if (fileStatus) fileStatus.textContent = "New sound selected";
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // Tab Logic
    const tabs = document.querySelectorAll('.day-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            try {
                // Save current inputs to state before switching
                saveCurrentTabInputs();

                // Switch active tab
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                currentSettingsDay = tab.dataset.day;

                // Render inputs for new day
                renderSubjectInputs();
            } catch (e) {
                console.error("Tab switch error:", e);
            }
        });
    });

    // Initial Render
    renderSubjectInputs();

    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) {
        settingsForm.addEventListener('submit', (e) => {
            e.preventDefault();

            try {
                // Save currently visible inputs first
                saveCurrentTabInputs();

                const newSettings = {
                    schoolUrl: document.getElementById('schoolUrl').value,
                    classStartTime: document.getElementById('classStartTime').value,
                    classDuration: parseInt(document.getElementById('classDuration').value),
                    breakDuration: parseInt(document.getElementById('breakDuration').value),
                    lunchStartTime: document.getElementById('lunchStartTime').value,
                    lunchDuration: parseInt(document.getElementById('lunchDuration').value),
                    arrivalMessage: document.getElementById('arrivalMessage').value,
                    lunchMessage: document.getElementById('lunchMessage').value,
                    dismissalMessage: document.getElementById('dismissalMessage').value,
                    enableAlert: enableAlertCheckbox ? enableAlertCheckbox.checked : false,
                    alertSoundData: tempAudioData,
                    subjects: settings.subjects // Already updated by saveCurrentTabInputs
                };
                saveSettings(newSettings);
            } catch (e) {
                console.error("Save settings error:", e);
                alert("Error saving settings. Please check console.");
            }
        });
    }
}

function renderSubjectInputs() {
    const container = document.getElementById('subjectInputsContainer');
    if (!container) return; // Guard clause
    container.innerHTML = '';

    // Ensure the array exists for the current day
    if (!settings.subjects[currentSettingsDay]) {
        settings.subjects[currentSettingsDay] = JSON.parse(JSON.stringify(defaultSettings.subjects['Mon']));
    }

    const currentSubjects = settings.subjects[currentSettingsDay];

    for (let i = 0; i < 6; i++) {
        const wrapper = document.createElement('div');
        wrapper.className = 'mb-2 p-2 border border-white/10 rounded bg-white/5';
        wrapper.style.display = 'grid';
        wrapper.style.gridTemplateColumns = '0.5fr 1fr 1fr 1fr';
        wrapper.style.gap = '10px';
        wrapper.style.alignItems = 'center';

        const label = document.createElement('label');
        label.textContent = `Period ${i + 1}`;
        label.className = 'text-sm text-gray-400';
        wrapper.appendChild(label);

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.className = 'form-control';
        nameInput.placeholder = 'Subject';
        nameInput.value = currentSubjects[i] ? currentSubjects[i].name : `Period ${i + 1}`;
        nameInput.dataset.index = i;
        nameInput.dataset.field = 'name';
        wrapper.appendChild(nameInput);

        const msgInput = document.createElement('input');
        msgInput.type = 'text';
        msgInput.className = 'form-control';
        msgInput.placeholder = 'Class Msg';
        msgInput.value = currentSubjects[i] ? currentSubjects[i].message : '';
        msgInput.dataset.index = i;
        msgInput.dataset.field = 'message';
        wrapper.appendChild(msgInput);

        const prepMsgInput = document.createElement('input');
        prepMsgInput.type = 'text';
        prepMsgInput.className = 'form-control';
        prepMsgInput.placeholder = 'Prep Msg';
        prepMsgInput.value = currentSubjects[i] ? (currentSubjects[i].prepMessage || '') : '';
        prepMsgInput.dataset.index = i;
        prepMsgInput.dataset.field = 'prepMessage';
        wrapper.appendChild(prepMsgInput);

        container.appendChild(wrapper);
    }
}

function saveCurrentTabInputs() {
    const container = document.getElementById('subjectInputsContainer');
    if (!container) return;

    // We need to reconstruct the array of objects
    const newSubjects = [];
    for (let i = 0; i < 6; i++) {
        const nameInput = container.querySelector(`input[data-index="${i}"][data-field="name"]`);
        const msgInput = container.querySelector(`input[data-index="${i}"][data-field="message"]`);
        const prepMsgInput = container.querySelector(`input[data-index="${i}"][data-field="prepMessage"]`);

        if (nameInput && msgInput) {
            newSubjects.push({
                name: nameInput.value,
                message: msgInput.value,
                prepMessage: prepMsgInput ? prepMsgInput.value : ''
            });
        } else {
            newSubjects.push({ name: `Period ${i + 1}`, message: '', prepMessage: '' });
        }
    }
    settings.subjects[currentSettingsDay] = newSubjects;
}

// Schedule Logic
function generateSchedule() {
    schedule = [];
    const [startHour, startMinute] = settings.classStartTime.split(':').map(Number);
    const [lunchHour, lunchMinute] = settings.lunchStartTime.split(':').map(Number);

    let currentTime = new Date();
    currentTime.setHours(startHour, startMinute, 0, 0);

    const lunchTime = new Date();
    lunchTime.setHours(lunchHour, lunchMinute, 0, 0);

    // Determine current day subjects
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = days[new Date().getDay()];

    // If weekend, maybe show empty or just Mon schedule as fallback?
    // Let's use Mon schedule if weekend for now, or just empty.
    const todaySubjects = settings.subjects[today] || settings.subjects['Mon'];

    let period = 1;

    // Morning classes
    while (currentTime < lunchTime) {
        // Class Time
        let endTime = new Date(currentTime.getTime() + settings.classDuration * 60000);
        if (endTime > lunchTime) endTime = lunchTime; // Cap at lunch

        const subject = todaySubjects[period - 1] || { name: `Period ${period}`, message: '', prepMessage: '' };

        schedule.push({
            type: 'class',
            name: subject.name,
            message: subject.message,
            start: new Date(currentTime),
            end: new Date(endTime)
        });

        currentTime = endTime;

        // Break Time (if not lunch yet)
        if (currentTime < lunchTime) {
            let breakEnd = new Date(currentTime.getTime() + settings.breakDuration * 60000);

            // Find next class to show prep message
            const nextSubject = todaySubjects[period] || { name: `Period ${period + 1}`, message: '', prepMessage: '' };
            const prepMsg = nextSubject.prepMessage ? `Prepare: ${nextSubject.prepMessage}` : 'Break Time';

            schedule.push({
                type: 'break',
                name: prepMsg,
                start: new Date(currentTime),
                end: new Date(breakEnd)
            });
            currentTime = breakEnd;
        }
        period++;
    }

    // Lunch Time
    let lunchEnd = new Date(lunchTime.getTime() + settings.lunchDuration * 60000);
    schedule.push({
        type: 'lunch',
        name: settings.lunchMessage || 'Lunch Time',
        start: new Date(lunchTime),
        end: new Date(lunchEnd)
    });

    currentTime = lunchEnd;

    // Afternoon classes
    while (period <= 6) {
        // Class Time
        let endTime = new Date(currentTime.getTime() + settings.classDuration * 60000);

        const subject = todaySubjects[period - 1] || { name: `Period ${period}`, message: '', prepMessage: '' };

        schedule.push({
            type: 'class',
            name: subject.name,
            message: subject.message,
            start: new Date(currentTime),
            end: new Date(endTime)
        });

        currentTime = endTime;

        // Break Time (except after last period)
        if (period < 6) {
            let breakEnd = new Date(currentTime.getTime() + settings.breakDuration * 60000);

            // Find next class to show prep message
            const nextSubject = todaySubjects[period] || { name: `Period ${period + 1}`, message: '', prepMessage: '' };
            const prepMsg = nextSubject.prepMessage ? `Prepare: ${nextSubject.prepMessage}` : 'Break Time';

            schedule.push({
                type: 'break',
                name: prepMsg,
                start: new Date(currentTime),
                end: new Date(breakEnd)
            });
            currentTime = breakEnd;
        }
        period++;
    }
}

function checkSchedule() {
    const now = new Date();
    const currentEvent = schedule.find(item => now >= item.start && now < item.end);

    const eventNameEl = document.getElementById('eventName');
    const timerEl = document.getElementById('timer');
    const statusMessageEl = document.getElementById('statusMessage');
    const lunchLink = document.getElementById('lunchLink');

    if (currentEvent) {
        if (eventNameEl) eventNameEl.textContent = currentEvent.name;

        const remaining = Math.ceil((currentEvent.end - now) / 1000);
        if (timerEl) timerEl.textContent = formatTime(remaining);

        // Status Message
        if (statusMessageEl) {
            if (currentEvent.type === 'class') {
                // Use custom message if available, otherwise default
                statusMessageEl.textContent = currentEvent.message || "Class in session";
                statusMessageEl.className = "status-message status-class";
            } else if (currentEvent.type === 'break') {
                // Break name already contains prep message if available
                statusMessageEl.textContent = "Break Time - Prepare for next class";
                statusMessageEl.className = "status-message status-break";

                // Audio Alert (3 mins before)
                if (remaining <= 180 && !alertPlayed && settings.enableAlert) {
                    playAlert();
                }
            } else if (currentEvent.type === 'lunch') {
                statusMessageEl.textContent = "Lunch Break";
                statusMessageEl.className = "status-message status-lunch";

                // Audio Alert (3 mins before end of lunch)
                if (remaining <= 180 && !alertPlayed && settings.enableAlert) {
                    playAlert();
                }
            }
        }

        // Reset alert flag if we moved to a new event (simple check)
        if (remaining > 185) alertPlayed = false;

        // Lunch Link Visibility
        if (currentEvent.type === 'lunch' && settings.schoolUrl) {
            if (lunchLink) lunchLink.classList.remove('hidden');
        } else {
            // Keep visible if URL is set, or hide? 
            // User wants to view menu. Usually always visible is better if URL is set.
            // But let's stick to "always visible if URL set" logic in init.
            // So we don't need to toggle hidden here unless we want to hide it during class.
            // Let's leave it visible if initialized.
        }

    } else {
        // No current event (Before school or After school)
        if (schedule.length > 0) {
            if (now < schedule[0].start) {
                // Before first class
                if (eventNameEl) eventNameEl.textContent = "Welcome";
                if (statusMessageEl) {
                    statusMessageEl.textContent = settings.arrivalMessage || "Good Morning! Prepare for class.";
                    statusMessageEl.className = "status-message";
                }
                const remaining = Math.ceil((schedule[0].start - now) / 1000);
                if (timerEl) timerEl.textContent = formatTime(remaining);
            } else {
                // After last class
                if (eventNameEl) eventNameEl.textContent = "Dismissal";
                if (statusMessageEl) {
                    statusMessageEl.textContent = settings.dismissalMessage || "School is over. Have a great day!";
                    statusMessageEl.className = "status-message";
                }
                if (timerEl) timerEl.textContent = "00:00";
            }
        } else {
            if (eventNameEl) eventNameEl.textContent = "No Schedule";
            if (timerEl) timerEl.textContent = "--:--";
        }
    }
}


