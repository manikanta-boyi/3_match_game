// --- Game Configuration ---
const BOARD_SIZE = 8;
const TILE_IMAGE_PATHS = [
    'images/gem_red.png',    // 0: Red Heart/Gem
    'images/gem_blue.png',   // 1: Blue Star/Gem
    'images/gem_green.png',  // 2: Green Clover/Gem
    'images/gem_purple.png'  // 3: Purple Orb/Gem
];

const boardElement = document.getElementById('board');
const scoreDisplay = document.getElementById('score-display');
const scoreIncrement = 10;

let gameBoard = [];
let score = 0;
let selectedTile = null; 
let isProcessing = false; 

// --- Helper Functions ---

function getTileType(r, c) {
    if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        return gameBoard[r][c];
    }
    return null;
}

function updateScore(points) {
    score += points;
    scoreDisplay.textContent = `Score: ${score}`;
}

// --- Rendering and Initialization ---

function renderBoard() {
    boardElement.innerHTML = ''; 
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const typeIndex = gameBoard[r][c];
            const tile = document.createElement('div');
            
            if (typeIndex === -1) {
                tile.classList.add('empty');
            } else {
                tile.classList.add('tile');
                tile.style.backgroundImage = `url('${TILE_IMAGE_PATHS[typeIndex]}')`;
                tile.style.backgroundSize = '85%'; 
                tile.style.backgroundRepeat = 'no-repeat';
                tile.style.backgroundPosition = 'center';
            }
            
            tile.dataset.row = r;
            tile.dataset.col = c;
            tile.style.gridRow = r + 1;
            tile.style.gridColumn = c + 1;

            tile.onclick = () => handleTileClick(r, c);
            
            boardElement.appendChild(tile);
        }
    }
}

function initializeBoard() {
    for (let r = 0; r < BOARD_SIZE; r++) {
        gameBoard[r] = [];
        for (let c = 0; c < BOARD_SIZE; c++) {
            let type;
            do {
                type = Math.floor(Math.random() * TILE_IMAGE_PATHS.length);
            } while (checkInitialMatch(r, c, type)); 
            gameBoard[r][c] = type;
        }
    }
    renderBoard();
}

function checkInitialMatch(r, c, type) {
    if (c >= 2 && getTileType(r, c - 1) === type && getTileType(r, c - 2) === type) return true;
    if (r >= 2 && getTileType(r - 1, c) === type && getTileType(r - 2, c) === type) return true;
    
    if (r >= 1 && c >= 1 && 
        getTileType(r - 1, c) === type && 
        getTileType(r, c - 1) === type && 
        getTileType(r - 1, c - 1) === type) return true;
        
    return false;
}

// --- Tile Interaction and Swap Logic ---

function areAdjacent(r1, c1, r2, c2) {
    return (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1);
}

function handleTileClick(r, c) {
    if (isProcessing) return;

    const currentTileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    if (currentTileElement.classList.contains('empty')) return;

    if (selectedTile === null) {
        selectedTile = {r, c};
        currentTileElement.classList.add('selected'); 
        return;
    }

    const {r: r1, c: c1} = selectedTile;
    const r2 = r;
    const c2 = c;

    const firstTileElement = document.querySelector(`[data-row="${r1}"][data-col="${c1}"]`);
    if (firstTileElement) { 
        firstTileElement.classList.remove('selected');
    }

    if (r1 === r2 && c1 === c2) {
        selectedTile = null;
        return;
    }

    if (!areAdjacent(r1, c1, r2, c2)) {
        selectedTile = {r, c};
        currentTileElement.classList.add('selected'); 
        return;
    }

    selectedTile = null;
    isProcessing = true;
    
    swapTiles(r1, c1, r2, c2, false); // Logical swap first
    
    if (processSwap(r1, c1, r2, c2)) {
        // Match found: proceed with visual swap and game loop
        const element1 = document.querySelector(`[data-row="${r1}"][data-col="${c1}"]`);
        const element2 = document.querySelector(`[data-row="${r2}"][data-col="${c2}"]`);
        
        if (element1 && element2) {
            animateSwap(element1, element2, r1, c1, r2, c2);
        }
        setTimeout(gameLoop, 150); 
    } else {
        // Match NOT found: swap back
        swapTiles(r1, c1, r2, c2, true); 
        isProcessing = false;
    }
}

function animateSwap(el1, el2, r1, c1, r2, c2) {
    let dx = c2 - c1;
    let dy = r2 - r1;
    
    el1.style.transition = 'transform 0.15s ease-in-out';
    el2.style.transition = 'transform 0.15s ease-in-out';
    
    el1.style.transform = `translate(${dx * 100}%, ${dy * 100}%)`;
    el2.style.transform = `translate(${-dx * 100}%, ${-dy * 100}%)`;

    setTimeout(() => {
        el1.style.transition = '';
        el2.style.transition = '';
        el1.style.transform = '';
        el2.style.transform = '';
        renderBoard(); 
    }, 150); 
}

function swapTiles(r1, c1, r2, c2, visualOnly) {
    const temp = gameBoard[r1][c1];
    gameBoard[r1][c1] = gameBoard[r2][c2];
    gameBoard[r2][c2] = temp;

    if (visualOnly) {
        renderBoard();
    }
}

function processSwap(r1, c1, r2, c2) {
    let matches1 = findMatches(r1, c1);
    let matches2 = findMatches(r2, c2);
    
    if (matches1.length > 0 || matches2.length > 0) {
        return true;
    } else {
        return false;
    }
}

// --- Particle Animation Function (FINAL: Includes Reflow Fix) ---
function createParticleEffect(tileElement, color) {
    const rect = tileElement.getBoundingClientRect();
    const boardRect = boardElement.getBoundingClientRect();

    // Calculate center of the tile relative to the board's top-left corner
    const startX = rect.left + (rect.width / 2) - boardRect.left;
    const startY = rect.top + (rect.height / 2) - boardRect.top;

    const numParticles = 10; 
    for (let i = 0; i < numParticles; i++) {
        const particle = document.createElement('div');
        particle.classList.add('particle');
        
        const size = Math.random() * 8 + 3;
        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;

        // Set starting position based on tile center
        particle.style.left = `${startX - size / 2}px`;
        particle.style.top = `${startY - size / 2}px`;
        
        // SET PARTICLE COLOR VARIABLE
        particle.style.setProperty('--particle-color', color); 

        // CALCULATE SCATTERING VARIABLES
        const distanceX = Math.random() * 60 + 20;
        const distanceY = Math.random() * 80 + 50;
        particle.style.setProperty('--x', `${distanceX * (Math.random() > 0.5 ? 1 : -1)}px`); 
        particle.style.setProperty('--y', `${distanceY}px`); 

        boardElement.appendChild(particle);

        // --- CRITICAL REFLOW FIX ---
        // Forces the browser to calculate the particle's initial size/position/style 
        // before the CSS animation takes over.
        particle.offsetHeight; 
        // ---------------------------

        particle.addEventListener('animationend', () => {
            particle.remove();
        });
    }
}


// --- Game Loop (Match, Clear, Gravity, Refill) ---

async function gameLoop() {
    let matchesFound;
    do {
        // Gravity and refill are awaited inside findAndClearAllMatches
        matchesFound = await findAndClearAllMatches();
        
    } while (matchesFound);
    
    // Lock is released only when the board is fully stable
    isProcessing = false;
}

function findMatches(r, c) {
    const targetType = getTileType(r, c);
    if (targetType === null || targetType === -1) return [];
    let matches = [];
    
    // 1. Horizontal Check
    let h_matches = [{r, c}];
    let h_left = c - 1;
    while (h_left >= 0 && getTileType(r, h_left) === targetType) {
        h_matches.push({r, c: h_left});
        h_left--;
    }
    let h_right = c + 1;
    while (h_right < BOARD_SIZE && getTileType(r, h_right) === targetType) {
        h_matches.push({r, c: h_right});
        h_right++;
    }
    if (h_matches.length >= 3) matches = matches.concat(h_matches);

    // 2. Vertical Check
    let v_matches = [{r, c}];
    let v_up = r - 1;
    while (v_up >= 0 && getTileType(v_up, c) === targetType) {
        v_matches.push({r: v_up, c});
        v_up--;
    }
    let v_down = r + 1;
    while (v_down < BOARD_SIZE && getTileType(v_down, c) === targetType) {
        v_matches.push({r: v_down, c});
        v_down++;
    }
    if (v_matches.length >= 3) matches = matches.concat(v_matches);

    // 3. Square (2x2) Check
    const squareChecks = [
        { r0: r, c0: c },
        { r0: r - 1, c0: c },
        { r0: r, c0: c - 1 },
        { r0: r - 1, c0: c - 1 }
    ];

    squareChecks.forEach(({ r0, c0 }) => {
        if (r0 >= 0 && r0 < BOARD_SIZE - 1 && c0 >= 0 && c0 < BOARD_SIZE - 1) {
            const tl = getTileType(r0, c0);
            const tr = getTileType(r0, c0 + 1);
            const bl = getTileType(r0 + 1, c0);
            const br = getTileType(r0 + 1, c0 + 1);

            if (tl === targetType && tl === tr && tl === bl && tl === br) {
                matches.push({ r: r0, c: c0 }, { r: r0, c: c0 + 1 }, { r: r0 + 1, c: c0 }, { r: r0 + 1, c: c0 + 1 });
            }
        }
    });

    // Remove duplicates
    const uniqueMatches = [];
    const matchMap = new Set();
    matches.forEach(match => {
        const key = `${match.r}-${match.c}`;
        if (!matchMap.has(key)) {
            matchMap.add(key);
            uniqueMatches.push(match);
        }
    });

    return uniqueMatches;
}

// --- Modified findAndClearAllMatches (CRITICAL: Added 100ms delay) ---
async function findAndClearAllMatches() {
    let tilesToClear = new Set();
    
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const matches = findMatches(r, c);
            if (matches.length >= 3) {
                matches.forEach(m => tilesToClear.add(`${m.r}-${m.c}`));
            }
        }
    }
    
    if (tilesToClear.size === 0) return false;

    // Trigger particle effect and hide tile instantly
    tilesToClear.forEach(key => {
        const [r, c] = key.split('-').map(Number);
        const tileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
        if (tileElement) {
            const tileType = gameBoard[r][c];
            let particleColor = '#ccc'; 
            if (tileType !== -1 && TILE_IMAGE_PATHS[tileType]) {
                const colorName = TILE_IMAGE_PATHS[tileType].match(/gem_([a-z]+)\.png/);
                if (colorName && colorName[1]) {
                    const colorMap = {
                        red: '#FF4136',
                        blue: '#0074D9',
                        green: '#2ECC40',
                        purple: '#B10DC9'
                    };
                    particleColor = colorMap[colorName[1]] || particleColor;
                }
            }
            createParticleEffect(tileElement, particleColor);
            tileElement.style.opacity = '0'; // Hide the original tile instantly
        }
    });
    
    updateScore(tilesToClear.size * scoreIncrement);

    // --- CRITICAL TIMING DELAY ---
    // Wait 100ms to allow the particle animation to fully start and be rendered 
    // before the tile data is logically cleared and gravity begins.
    await new Promise(resolve => setTimeout(resolve, 400)); 
    // -----------------------------

    // Clear the logical board after the delay
    tilesToClear.forEach(key => {
        const [r, c] = key.split('-').map(Number);
        gameBoard[r][c] = -1;
    });
    
    // Wait for gravity and refill to complete
    await applyGravity();
    await refillBoard();
    
    return true; // Indicate that matches were found and cleared
}

// --- Gravity and Refill Logic ---

async function applyGravity() {
    const fallDistances = Array(BOARD_SIZE).fill(0).map(() => Array(BOARD_SIZE).fill(0));
    
    for (let c = 0; c < BOARD_SIZE; c++) {
        let writeRow = BOARD_SIZE - 1;
        for (let r = BOARD_SIZE - 1; r >= 0; r--) {
            if (gameBoard[r][c] !== -1) {
                if (r !== writeRow) {
                    fallDistances[r][c] = writeRow - r;
                    gameBoard[writeRow][c] = gameBoard[r][c];
                    gameBoard[r][c] = -1;
                }
                writeRow--;
            }
        }
    }
    
    renderBoard(); 
    
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const tileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
            if (tileElement && fallDistances[r][c] > 0) {
                const distance = fallDistances[r][c] * 100; 
                
                tileElement.style.transition = 'none';
                tileElement.style.transform = `translateY(-${distance}%)`;
                
                tileElement.offsetHeight; 
                
                tileElement.style.transition = 'transform 0.25s ease-in';
                tileElement.style.transform = 'translateY(0)';
            }
        }
    }
    await new Promise(resolve => setTimeout(resolve, 300)); 
}

async function refillBoard() {
    const newTileDistances = Array(BOARD_SIZE).fill(0).map(() => Array(BOARD_SIZE).fill(0));
    
    for (let c = 0; c < BOARD_SIZE; c++) {
        let emptyCount = 0;
        for (let r = BOARD_SIZE - 1; r >= 0; r--) {
            if (gameBoard[r][c] === -1) {
                emptyCount++;
            }
        }
        for (let r = 0; r < emptyCount; r++) {
            gameBoard[r][c] = Math.floor(Math.random() * TILE_IMAGE_PATHS.length);
            newTileDistances[r][c] = emptyCount; 
        }
    }
    
    renderBoard(); 
    
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const tileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
            if (tileElement && newTileDistances[r][c] > 0) {
                const distance = newTileDistances[r][c] * 100; 
                
                tileElement.style.transition = 'none';
                tileElement.style.transform = `translateY(-${distance}%)`;
                
                tileElement.offsetHeight; 
                
                // Optimized refill animation speed (0.3s cubic-bezier)
                tileElement.style.transition = 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)'; 
                tileElement.style.transform = 'translateY(0)';
            }
        }
    }
    await new Promise(resolve => setTimeout(resolve, 300)); 
}

// --- Start the Game ---
initializeBoard();