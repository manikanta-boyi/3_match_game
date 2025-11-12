// --- Game Configuration ---
const BOARD_SIZE = 8;
const TILE_IMAGE_PATHS = [
    'images/gem_red.png',    // 0: Red Heart/Gem
    'images/gem_blue.png',   // 1: Blue Star/Gem
    'images/gem_green.png',  // 2: Green Clover/Gem
    'images/gem_purple.png'  // 3: Purple Orb/Gem
];

// New special tile indices (must be unique and non-negative)
const TILE_TYPES_COUNT = TILE_IMAGE_PATHS.length; // 4
const POWERUP_ROW = TILE_TYPES_COUNT;             // 4: Clears Row
const POWERUP_COL = TILE_TYPES_COUNT + 1;         // 5: Clears Column
const POWERUP_COLOR_BOMB = TILE_TYPES_COUNT + 2;  // 6: Clears All of a Color

// New array to hold all image paths (including power-ups)
const ALL_IMAGE_PATHS = [
    ...TILE_IMAGE_PATHS,
    'images/powerup_row.png',    // 4
    'images/powerup_col.png',    // 5
    'images/powerup_bomb.png'    // 6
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
                // Use ALL_IMAGE_PATHS for both regular and power-up tiles
                if (ALL_IMAGE_PATHS[typeIndex]) {
                    tile.style.backgroundImage = `url('${ALL_IMAGE_PATHS[typeIndex]}')`;
                }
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
                // Only generate regular tiles for initialization
                type = Math.floor(Math.random() * TILE_TYPES_COUNT); 
            } while (checkInitialMatch(r, c, type)); 
            gameBoard[r][c] = type;
        }
    }
    renderBoard();
}

function checkInitialMatch(r, c, type) {
    if (c >= 2 && getTileType(r, c - 1) === type && getTileType(r, c - 2) === type) return true;
    if (r >= 2 && getTileType(r - 1, c) === type && getTileType(r - 2, c) === type) return true;
    
    return false;
}

// --- Tile Interaction and Swap Logic ---

function areAdjacent(r1, c1, r2, c2) {
    return (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1);
}

// --- Modified handleTileClick (Power-up Activation Logic) ---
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
    
    // Remove selection from the first tile
    const firstTileElement = document.querySelector(`[data-row="${r1}"][data-col="${c1}"]`);
    if (firstTileElement) { 
        firstTileElement.classList.remove('selected');
    }

    // Single-click activation for Line Blasts (Row/Col)
    const type1 = gameBoard[r1][c1];
    const type2 = gameBoard[r2][c2];

    if ((type1 === POWERUP_ROW || type1 === POWERUP_COL) && (r1 === r2 && c1 === c2)) {
        selectedTile = null;
        return activateLineBlast(r1, c1);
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
    
    // --- Special Power-up Swaps ---
    if (type1 === POWERUP_COLOR_BOMB) {
        return activateColorBomb(r1, c1, type2); // Bomb swaps with other tile
    }
    if (type2 === POWERUP_COLOR_BOMB) {
        return activateColorBomb(r2, c2, type1); // Other tile swaps with bomb
    }
    if (type1 === POWERUP_ROW || type1 === POWERUP_COL) {
        return activateLineBlastSwap(r1, c1, r2, c2); // Line blast swaps with another tile
    }
    if (type2 === POWERUP_ROW || type2 === POWERUP_COL) {
        return activateLineBlastSwap(r2, c2, r1, c1); // Other tile swaps with line blast
    }
    
    // --- Normal Swap Logic ---
    swapTiles(r1, c1, r2, c2, false); 
    
    if (processSwap(r1, c1, r2, c2)) {
        const element1 = document.querySelector(`[data-row="${r1}"][data-col="${c1}"]`);
        const element2 = document.querySelector(`[data-row="${r2}"][data-col="${c2}"]`);
        
        if (element1 && element2) {
            animateSwap(element1, element2, r1, c1, r2, c2);
        }
        setTimeout(gameLoop, 150); 
    } else {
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

// --- Particle Animation Function (Includes Reflow Fix) ---
function createParticleEffect(tileElement, color) {
    const rect = tileElement.getBoundingClientRect();
    const boardRect = boardElement.getBoundingClientRect();

    const startX = rect.left + (rect.width / 2) - boardRect.left;
    const startY = rect.top + (rect.height / 2) - boardRect.top;

    const numParticles = 10; 
    for (let i = 0; i < numParticles; i++) {
        const particle = document.createElement('div');
        particle.classList.add('particle');
        
        const size = Math.random() * 8 + 3;
        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;

        particle.style.left = `${startX - size / 2}px`;
        particle.style.top = `${startY - size / 2}px`;
        
        particle.style.setProperty('--particle-color', color); 

        const distanceX = Math.random() * 60 + 20;
        const distanceY = Math.random() * 80 + 50;
        particle.style.setProperty('--x', `${distanceX * (Math.random() > 0.5 ? 1 : -1)}px`); 
        particle.style.setProperty('--y', `${distanceY}px`); 

        boardElement.appendChild(particle);

        // CRITICAL REFLOW FIX
        particle.offsetHeight; 

        particle.addEventListener('animationend', () => {
            particle.remove();
        });
    }
}

// --- Power-up Effect Functions ---

function getTileColor(typeIndex) {
    const colorMap = {
        0: '#FF4136', // red
        1: '#0074D9', // blue
        2: '#2ECC40', // green
        3: '#B10DC9'  // purple
    };
    return colorMap[typeIndex] || '#ccc';
}

async function activateLineBlast(r, c) {
    isProcessing = true;
    const type = gameBoard[r][c];
    let tilesToClear = new Set();
    
    // Add the power-up tile itself
    tilesToClear.add(`${r}-${c}`); 

    if (type === POWERUP_ROW) {
        for (let col = 0; col < BOARD_SIZE; col++) tilesToClear.add(`${r}-${col}`);
    } else if (type === POWERUP_COL) {
        for (let row = 0; row < BOARD_SIZE; row++) tilesToClear.add(`${row}-${c}`);
    }
    
    // Visual break effect
    tilesToClear.forEach(key => {
        const [tr, tc] = key.split('-').map(Number);
        const tileElement = document.querySelector(`[data-row="${tr}"][data-col="${tc}"]`);
        if (tileElement && gameBoard[tr][tc] !== -1) {
            const tileType = gameBoard[tr][tc] < TILE_TYPES_COUNT ? gameBoard[tr][tc] : 0; // Use a default color for power-ups
            createParticleEffect(tileElement, getTileColor(tileType));
            tileElement.style.opacity = '0';
        }
        gameBoard[tr][tc] = -1; // Clear logically
    });

    updateScore(tilesToClear.size * scoreIncrement);

    // Wait for break animation
    await new Promise(resolve => setTimeout(resolve, 400)); 
    
    await applyGravity();
    await refillBoard();
    
    await gameLoop(); 
    isProcessing = false;
}

// Line Blast Swapped with other tile (e.g., Row blast + Gem = Row + Column)
async function activateLineBlastSwap(r1, c1, r2, c2) {
    // Perform the swap visually first
    swapTiles(r1, c1, r2, c2, false);
    
    const type1 = gameBoard[r1][c1]; // Line blast type
    let tilesToClear = new Set();
    
    // 1. Clear Row/Col based on the Line Blast
    if (type1 === POWERUP_ROW) {
        for (let col = 0; col < BOARD_SIZE; col++) tilesToClear.add(`${r1}-${col}`);
    } else if (type1 === POWERUP_COL) {
        for (let row = 0; row < BOARD_SIZE; row++) tilesToClear.add(`${row}-${c1}`);
    }

    // 2. Clear Row/Col based on the direction of swap (r2, c2)
    // For simplicity, we'll only clear the row/col of the powerup itself after the swap
    
    // Clear the logical board and apply particles
    tilesToClear.forEach(key => {
        const [tr, tc] = key.split('-').map(Number);
        const tileElement = document.querySelector(`[data-row="${tr}"][data-col="${tc}"]`);
        if (tileElement && gameBoard[tr][tc] !== -1) {
            const tileType = gameBoard[tr][tc] < TILE_TYPES_COUNT ? gameBoard[tr][tc] : 0;
            createParticleEffect(tileElement, getTileColor(tileType));
            tileElement.style.opacity = '0';
        }
        gameBoard[tr][tc] = -1;
    });

    updateScore(tilesToClear.size * scoreIncrement);

    await new Promise(resolve => setTimeout(resolve, 400));
    
    await applyGravity();
    await refillBoard();
    
    await gameLoop();
    isProcessing = false;
}


async function activateColorBomb(bombR, bombC, targetType) {
    isProcessing = true;
    let tilesToClear = new Set();
    
    // If the target is a power-up, clear all power-ups of that type instead
    if (targetType >= TILE_TYPES_COUNT) {
        // Swap with a power-up clears ALL power-ups of the same type (e.g. all Row Blasts)
        const specificPowerupType = targetType;
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (gameBoard[r][c] === specificPowerupType) {
                    tilesToClear.add(`${r}-${c}`);
                }
            }
        }
    } else {
        // Find all tiles matching the swapped target type (regular gem)
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (gameBoard[r][c] === targetType) {
                    tilesToClear.add(`${r}-${c}`);
                }
            }
        }
    }
    
    // The Color Bomb tile itself gets cleared
    tilesToClear.add(`${bombR}-${bombC}`);

    // Clear logically and trigger particles
    tilesToClear.forEach(key => {
        const [tr, tc] = key.split('-').map(Number);
        const tileElement = document.querySelector(`[data-row="${tr}"][data-col="${tc}"]`);
        if (tileElement && gameBoard[tr][tc] !== -1) {
             const tileType = gameBoard[tr][tc] < TILE_TYPES_COUNT ? gameBoard[tr][tc] : 0;
            // NOTE: Add animation for "electricity signal" here if desired.
            createParticleEffect(tileElement, getTileColor(tileType));
            tileElement.style.opacity = '0';
        }
        gameBoard[tr][tc] = -1; 
    });
    
    updateScore(tilesToClear.size * scoreIncrement);

    await new Promise(resolve => setTimeout(resolve, 400)); 

    await applyGravity();
    await refillBoard();
    
    await gameLoop();
    isProcessing = false;
}


// --- Game Loop (Match, Clear, Gravity, Refill) ---

async function gameLoop() {
    let matchesFound;
    do {
        matchesFound = await findAndClearAllMatches();
    } while (matchesFound);
    
    isProcessing = false;
}

// --- Modified findMatches (Power-up Creation Logic) ---
function findMatches(r, c) {
    const targetType = getTileType(r, c);
    // Only check for matches on regular tiles
    if (targetType === null || targetType === -1 || targetType >= TILE_TYPES_COUNT) return []; 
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

    if (h_matches.length >= 3) {
        if (h_matches.length >= 5) {
            h_matches.forEach(m => matches.push(m)); 
            matches.powerup = POWERUP_COLOR_BOMB;
            matches.powerup_r = r; // Center/start of match for powerup placement
            matches.powerup_c = c;
        } else if (h_matches.length === 4) {
            h_matches.forEach(m => matches.push(m));
            matches.powerup = POWERUP_ROW;
            matches.powerup_r = r;
            matches.powerup_c = c;
        } else {
            matches = matches.concat(h_matches);
        }
    }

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
    if (v_matches.length >= 3) {
        if (v_matches.length >= 5) {
            if (!matches.powerup || matches.powerup === POWERUP_ROW) {
                v_matches.forEach(m => matches.push(m));
                matches.powerup = POWERUP_COLOR_BOMB;
                matches.powerup_r = r;
                matches.powerup_c = c;
            }
        } else if (v_matches.length === 4) {
            if (!matches.powerup || matches.powerup === POWERUP_ROW) { 
                v_matches.forEach(m => matches.push(m));
                matches.powerup = POWERUP_COL; // Vertical match creates COL blast
                matches.powerup_r = r;
                matches.powerup_c = c;
            }
        } else {
            matches = matches.concat(v_matches);
        }
    }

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

    if (matches.powerup) {
        uniqueMatches.powerup = matches.powerup;
        uniqueMatches.powerup_r = matches.powerup_r;
        uniqueMatches.powerup_c = matches.powerup_c;
    }

    return uniqueMatches;
}

// --- Modified findAndClearAllMatches (Power-up Creation) ---
async function findAndClearAllMatches() {
    let tilesToClear = new Set();
    let powerupToCreate = null; 
    
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const matches = findMatches(r, c);
            if (matches.length >= 3) {
                matches.forEach(m => tilesToClear.add(`${m.r}-${m.c}`));
                
                if (matches.powerup) {
                    // Prioritize Color Bomb (highest index)
                    if (!powerupToCreate || matches.powerup > powerupToCreate.type) {
                        powerupToCreate = {
                            type: matches.powerup,
                            r: matches.powerup_r,
                            c: matches.powerup_c
                        };
                    }
                }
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
            // Only create particles for regular tiles being cleared
            if(tileType !== -1 && tileType < TILE_TYPES_COUNT) {
                createParticleEffect(tileElement, getTileColor(tileType));
            }
            tileElement.style.opacity = '0'; // Hide the original tile instantly
        }
    });
    
    updateScore(tilesToClear.size * scoreIncrement);

    // CRITICAL TIMING DELAY: 400ms to allow particles to animate
    await new Promise(resolve => setTimeout(resolve, 400)); 
    
    // Clear the logical board
    tilesToClear.forEach(key => {
        const [r, c] = key.split('-').map(Number);
        gameBoard[r][c] = -1;
    });

    // CREATE THE POWER-UP TILE at the designated spot
    if (powerupToCreate) {
        gameBoard[powerupToCreate.r][powerupToCreate.c] = powerupToCreate.type;
    }
    
    await applyGravity();
    await refillBoard();
    
    return true; 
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
            // Only refill with regular tiles
            gameBoard[r][c] = Math.floor(Math.random() * TILE_TYPES_COUNT); 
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
                
                tileElement.style.transition = 'transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94)'; 
                tileElement.style.transform = 'translateY(0)';
            }
        }
    }
    await new Promise(resolve => setTimeout(resolve, 300)); 
}

// --- Start the Game ---
initializeBoard();