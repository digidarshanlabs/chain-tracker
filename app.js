/**
 * CHAIN TRACKER - LOGIC
 * Core Philosophy: Strict consecutive streaks.
 * Data Source: localStorage
 */

// --- 1. UTILITIES & DATE LOGIC ---

// Returns today's date as "YYYY-MM-DD" based on local browser time
function getLocalDayString(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Generate unique ID
function uuid() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// --- 2. CORE STREAK LOGIC (PURE) ---

/**
 * Calculates current streak based on history and today's date.
 * Rule: Streak breaks if yesterday was not done.
 * @param {Object} history - Object where keys are YYYY-MM-DD strings and value is boolean
 * @param {String} todayStr - Today's date YYYY-MM-DD
 * @returns {Number} The calculated streak
 */
function calculateStreak(history, todayStr) {
    let streak = 0;
    
    // Check if today is done (add to streak if so)
    if (history[todayStr]) {
        streak++;
    }

    // Iterate backwards from Yesterday
    let datePointer = new Date(); // Starts now
    // Move pointer to yesterday
    datePointer.setDate(datePointer.getDate() - 1);
    
    while (true) {
        const dateString = getLocalDayString(datePointer);
        
        if (history[dateString]) {
            streak++;
            // Move back one more day
            datePointer.setDate(datePointer.getDate() - 1);
        } else {
            // CHAIN BROKEN: Stop counting immediately
            break;
        }
    }
    return streak;
}

// --- 3. STATE MANAGEMENT ---

const STORAGE_KEY = 'chain_tracker_data';

let habits = [];

function loadData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
        try {
            habits = JSON.parse(raw);
        } catch (e) {
            console.error("Data corruption", e);
            habits = [];
        }
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
    render();
}

// --- 4. EXPORT / IMPORT ---

function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(habits));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "habits_data.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (Array.isArray(imported)) {
                if(confirm("This will replace all current habits. Continue?")) {
                    habits = imported;
                    saveData();
                    alert("Import successful!");
                }
            } else {
                alert("Invalid JSON format.");
            }
        } catch (err) {
            alert("Error reading file.");
        }
    };
    reader.readAsText(file);
}

// --- 5. DOM & RENDERING ---

const listContainer = document.getElementById('habit-list');
const emptyState = document.getElementById('empty-state');
const inputName = document.getElementById('new-habit-name');

function render() {
    listContainer.innerHTML = '';
    const todayStr = getLocalDayString();

    if (habits.length === 0) {
        emptyState.style.display = 'block';
    } else {
        emptyState.style.display = 'none';
        
        habits.forEach(habit => {
            const streak = calculateStreak(habit.history || {}, todayStr);
            const isDoneToday = !!(habit.history && habit.history[todayStr]);

            const card = document.createElement('div');
            card.className = 'habit-card';
            
            // Streak Display Logic
            const hasStreak = streak > 0;
            const streakClass = hasStreak ? 'has-streak' : 'no-streak';
            const streakFire = hasStreak ? '🔥' : '';
            
            card.innerHTML = `
                <div class="habit-info">
                    <div class="habit-name">${habit.name}</div>
                    <button class="delete-btn" onclick="deleteHabit('${habit.id}')">Delete</button>
                </div>
                
                <div class="streak-display ${streakClass}">
                    <span class="streak-count" id="streak-${habit.id}">${streakFire} ${streak}</span>
                    <span class="streak-label">Streak</span>
                </div>

                <button class="check-btn ${isDoneToday ? 'done' : ''}" 
                        onclick="toggleHabit('${habit.id}')"
                        aria-label="Toggle habit for today">
                </button>
            `;
            listContainer.appendChild(card);
        });
    }
}

// --- 6. ACTIONS ---

function addHabit() {
    const name = inputName.value.trim();
    if (!name) return;

    const newHabit = {
        id: uuid(),
        name: name,
        createdDate: new Date().toISOString(),
        history: {} // Map: "YYYY-MM-DD": true
    };

    habits.push(newHabit);
    inputName.value = '';
    saveData();
}

function deleteHabit(id) {
    if (confirm("Delete this habit and all its history?")) {
        habits = habits.filter(h => h.id !== id);
        saveData();
    }
}

function toggleHabit(id) {
    const todayStr = getLocalDayString();
    const habit = habits.find(h => h.id === id);
    
    if (habit) {
        if (!habit.history) habit.history = {};

        if (habit.history[todayStr]) {
            // Uncheck
            delete habit.history[todayStr];
        } else {
            // Check
            habit.history[todayStr] = true;
            // Trigger specific visual feedback here if desired
        }
        
        // Optimistic UI update before save
        const streakEl = document.getElementById(`streak-${id}`);
        if(streakEl) streakEl.classList.add('pulse-anim');

        saveData();
    }
}

// --- 7. INITIALIZATION & EVENT LISTENERS ---

document.getElementById('btn-add').addEventListener('click', addHabit);
document.getElementById('btn-export').addEventListener('click', exportData);
document.getElementById('btn-import').addEventListener('click', () => document.getElementById('file-input').click());
document.getElementById('file-input').addEventListener('change', importData);

// Enter key support
inputName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addHabit();
});

// Init
loadData();
render();

// Service Worker Registration
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js')
        .then(() => console.log('Service Worker Registered'));
}
