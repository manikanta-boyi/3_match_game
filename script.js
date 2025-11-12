// --- Game Configuration ---
const BOARD_SIZE = 8;
const TILE_IMAGE_PATHS = [
    'images/gem_red.png',      // 0: Red Heart/Gem
    'images/gem_blue.png',     // 1: Blue Star/Gem
    'images/gem_green.png',    // 2: Green Clover/Gem
    'images/gem_purple.png'    // 3: Purple Orb/Gem
];

// New special tile indices (must be unique and non-negative)
const TILE_TYPES_COUNT = TILE_IMAGE_PATHS.length; // 4
const POWERUP_ROW = TILE_TYPES_COUNT;             // 4: Clears Row
const POWERUP_COL = TILE_TYPES_COUNT + 1;         // 5: Clears Column
const POWERUP_BOMB = TILE_TYPES_COUNT + 2;        // 6: Clears 3x3 Area
const POWERUP_COLOR_BOMB = TILE_TYPES_COUNT + 3;  // 7: Clears All of a Color

// New array to hold all image paths (including power-ups)
const ALL_IMAGE_PATHS = [
    ...TILE_IMAGE_PATHS,
    'images/powerup_row.png',     // 4
    'images/powerup_col.png',     // 5
    'images/powerup_bomb.png',    // 6
    'images/powerup_colorbomb.png' // 7
];

const boardElement = document.getElementById('board');
const scoreDisplay = document.getElementById('score-display');
const scoreIncrement = 10;
const COMBO_BONUS = 5; // Extra points per tile for combos (after the first match)

let gameBoard = [];
let score = 0;
// selectedTile now stores r, c, and timestamp for double-click detection
let selectedTile = null; 
let isProcessing = false; 
let comboCount = 0; // Tracks consecutive matches from gravity/refill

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

function getTileColor(typeIndex) {
    const colorMap = {
        0: '#FF4136', // red
        1: '#0074D9', // blue
        2: '#2ECC40', // green
        3: '#B10DC9'  // purple
    };
    // Use index 0 color for power-ups that need a color, or default
    return colorMap[typeIndex] || colorMap[0] || '#ccc'; 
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
    
    return (matches1.length > 0 || matches2.length > 0);
}

// --- handleTileClick (Updated for Swap Waiting and Double-Click Activation) ---
function handleTileClick(r, c) {
    if (isProcessing) return;

    const currentTileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    if (currentTileElement.classList.contains('empty')) return;
    
    const type = gameBoard[r][c];

    // Case 1: NO TILE IS SELECTED (First Click)
    if (selectedTile === null) {
        selectedTile = {r, c, timestamp: Date.now()};
        currentTileElement.classList.add('selected'); 
        return;
    }

    const {r: r1, c: c1, timestamp: t1} = selectedTile;
    const r2 = r;
    const c2 = c;
    
    // Remove selection from the first tile (always remove before processing)
    const firstTileElement = document.querySelector(`[data-row="${r1}"][data-col="${c1}"]`);
    if (firstTileElement) { 
        firstTileElement.classList.remove('selected');
    }
    
    // Case 2: CLICKING THE SAME TILE TWICE (Double Click)
    if (r1 === r2 && c1 === c2) {
        selectedTile = null; // Clear selection
        const doubleClickTime = Date.now();
        
        // Check if the click happened quickly (e.g., within 400ms)
        if (doubleClickTime - t1 < 400) { 
            // Activate Line Blast or Bomb immediately on double click
            if (type === POWERUP_ROW || type === POWERUP_COL) {
                isProcessing = true;
                return activateLineBlast(r, c);
            }
            if (type === POWERUP_BOMB) {
                isProcessing = true;
                return activateBomb(r, c);
            }
            // Color bomb still waits for swap
        }
        
        // If it was too slow or was a color bomb, just re-select it
        selectedTile = {r, c, timestamp: Date.now()};
        currentTileElement.classList.add('selected');
        return;
    }

    // Case 3: ADJACENT TILE CLICKED (Attempted Swap)
    if (!areAdjacent(r1, c1, r2, c2)) {
        // Not adjacent, so just select the new tile
        selectedTile = {r, c, timestamp: Date.now()};
        currentTileElement.classList.add('selected'); 
        return;
    }

    // --- SWAP LOGIC BEGINS HERE ---
    isProcessing = true;
    selectedTile = null; // Clear selection after successful adjacent click
    
    const type1 = gameBoard[r1][c1];
    const type2 = gameBoard[r2][c2];
    
    // --- Special Power-up Swaps & Combinations ---
    if (type1 >= TILE_TYPES_COUNT || type2 >= TILE_TYPES_COUNT) {
        
        // Scenario 3.1: Power-up + Power-up COMBINATION
        if (type1 >= TILE_TYPES_COUNT && type2 >= TILE_TYPES_COUNT) {
            // Perform the swap visually first
            swapTiles(r1, c1, r2, c2, false); 
            const element1 = document.querySelector(`[data-row="${r1}"][data-col="${c1}"]`);
            const element2 = document.querySelector(`[data-row="${r2}"][data-col="${c2}"]`);
            if (element1 && element2) {
                animateSwap(element1, element2, r1, c1, r2, c2);
            }
            
            // Wait for the animation to complete before activating the effect
            setTimeout(() => {
                activatePowerupCombo(r1, c1, r2, c2, type1, type2);
            }, 150);
            
            return; 
        }

        // Scenario 3.2: Color Bomb + Gem Swap 
        if (type1 === POWERUP_COLOR_BOMB) {
            return activateColorBomb(r1, c1, type2);
        }
        if (type2 === POWERUP_COLOR_BOMB) {
            return activateColorBomb(r2, c2, type1);
        }

        // Scenario 3.3: Line Blast/Bomb + Gem Swap 
        if (type1 >= POWERUP_ROW && type1 <= POWERUP_BOMB) {
            return activateSinglePowerupSwap(r1, c1, r2, c2); 
        }
        if (type2 >= POWERUP_ROW && type2 <= POWERUP_BOMB) {
            return activateSinglePowerupSwap(r2, c2, r1, c1);
        }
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
        // Swap did not make a match, swap back
        swapTiles(r1, c1, r2, c2, true); 
        isProcessing = false;
    }
}

// --- Particle and Floating Text Effects ---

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
        particle.offsetHeight; // CRITICAL REFLOW FIX

        particle.addEventListener('animationend', () => {
            particle.remove();
        });
    }
}

function createFloatingText(r, c, text, isCombo) {
    const tileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    if (!tileElement) return;

    const rect = tileElement.getBoundingClientRect();
    const boardRect = boardElement.getBoundingClientRect();

    const startX = rect.left + (rect.width / 2) - boardRect.left;
    const startY = rect.top + (rect.height / 2) - boardRect.top;

    const floater = document.createElement('div');
    floater.textContent = text;
    floater.classList.add('floater-score');
    if (isCombo) {
        floater.classList.add('combo');
    } else if (text.startsWith('+')) {
        floater.classList.add('match');
    }

    floater.style.left = `${startX}px`;
    floater.style.top = `${startY}px`;

    boardElement.appendChild(floater);

    floater.addEventListener('animationend', () => {
        floater.remove();
    });
}


// --- Power-up Effect Functions ---

// Helper to handle visual clearing (particles, score, clearing logical board)
async function clearTilesVisuals(tilesToClear, centerR, centerC, totalPoints) {
    
    // 1. Particle Effect and Hide
    tilesToClear.forEach(key => {
        const [r, c] = key.split('-').map(Number);
        const tileElement = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
        if (tileElement && gameBoard[r][c] !== -1) {
            // Use gem color if it's a regular gem, otherwise a default color
            const tileType = gameBoard[r][c] < TILE_TYPES_COUNT ? gameBoard[r][c] : 0; 
            createParticleEffect(tileElement, getTileColor(tileType));
            tileElement.style.opacity = '0';
        }
    });

    // 2. Floating Text & Score Update
    if (totalPoints > 0) {
        if (comboCount > 0) {
            createFloatingText(centerR, centerC, `${comboCount + 1}X COMBO!`, true);
        }
        createFloatingText(centerR, centerC, `+${totalPoints}`, false);
        updateScore(totalPoints);
        comboCount++;
    }

    // 3. Wait for animation
    await new Promise(resolve => setTimeout(resolve, 400));
    
    // 4. Clear Logical Board
    tilesToClear.forEach(key => {
        const [r, c] = key.split('-').map(Number);
        gameBoard[r][c] = -1;
    });
}

// Single-click Line Blast (Row/Col)
async function activateLineBlast(r, c) {
    // If called standalone (double click), ensure isProcessing is set true
    if (!isProcessing) isProcessing = true; 
    
    const type = gameBoard[r][c];
    let tilesToClear = new Set();
    
    // Add the power-up tile itself
    tilesToClear.add(`${r}-${c}`); 

    if (type === POWERUP_ROW) {
        for (let col = 0; col < BOARD_SIZE; col++) tilesToClear.add(`${r}-${col}`);
    } else if (type === POWERUP_COL) {
        for (let row = 0; row < BOARD_SIZE; row++) tilesToClear.add(`${row}-${c}`);
    }
    
    // Reset combo count only if this is the first action (i.e., not a chain reaction)
    if (comboCount === 0) comboCount = 0; 
    
    await clearTilesVisuals(tilesToClear, r, c, tilesToClear.size * scoreIncrement);

    await applyGravity();
    await refillBoard();
    
    await gameLoop(); 
    // Do NOT set isProcessing=false here if called from a combo, let the combo function handle the final unlock.
}

// Single-click Bomb (3x3 area)
async function activateBomb(r, c) {
    // If called standalone (double click), ensure isProcessing is set true
    if (!isProcessing) isProcessing = true;
    
    let tilesToClear = new Set();
    
    // Clear 3x3 area centered at (r, c)
    for (let row = r - 1; row <= r + 1; row++) {
        for (let col = c - 1; col <= c + 1; col++) {
            if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
                tilesToClear.add(`${row}-${col}`);
            }
        }
    }
    
    // Reset combo count only if this is the first action (i.e., not a chain reaction)
    if (comboCount === 0) comboCount = 0;
    
    await clearTilesVisuals(tilesToClear, r, c, tilesToClear.size * scoreIncrement);
    
    await applyGravity();
    await refillBoard();
    
    await gameLoop(); 
    // Do NOT set isProcessing=false here if called from a combo, let the combo function handle the final unlock.
}

// Gem swapped with Line Blast/Bomb (single activation after swap)
async function activateSinglePowerupSwap(powerupR, powerupC, targetR, targetC) {
    isProcessing = true;
    const type = gameBoard[powerupR][powerupC];

    // Perform the swap visually first
    swapTiles(powerupR, powerupC, targetR, targetC, false);
    renderBoard(); 
    
    // The power-up is now at (targetR, targetC)
    const activeR = targetR;
    const activeC = targetC;

    // Reset combo count for a player-initiated single power-up activation
    comboCount = 0;
    
    if (type === POWERUP_ROW || type === POWERUP_COL) {
        await activateLineBlast(activeR, activeC);
    } else if (type === POWERUP_BOMB) {
        await activateBomb(activeR, activeC);
    }
    // activateLineBlast/Bomb already handle gameLoop and gravity.
    isProcessing = false;
}


// Gem swapped with Color Bomb
async function activateColorBomb(bombR, bombC, targetType) {
    isProcessing = true;
    let tilesToClear = new Set();
    
    let actualTargetType = targetType;
    
    // If the target is a power-up (e.g., swapped with a line blast), choose a random gem color
    if (targetType >= TILE_TYPES_COUNT) {
        actualTargetType = Math.floor(Math.random() * TILE_TYPES_COUNT); 
    } 

    // Find all tiles matching the target type
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (gameBoard[r][c] === actualTargetType) {
                tilesToClear.add(`${r}-${c}`);
            }
        }
    }
    
    // The Color Bomb tile itself gets cleared
    tilesToClear.add(`${bombR}-${bombC}`);
    
    // Reset combo count for a player-initiated single power-up activation
    comboCount = 0;
    
    await clearTilesVisuals(tilesToClear, bombR, bombC, tilesToClear.size * scoreIncrement);

    await applyGravity();
    await refillBoard();
    
    await gameLoop();
    isProcessing = false;
}

// Power-up Swapped with Power-up (Combinations)
async function activatePowerupCombo(r1, c1, r2, c2, type1, type2) {
    isProcessing = true;
    let tilesToClear = new Set();
    let centerR = r1; 

    // The swap already occurred, so the power-ups are now at the opposite locations
    const swappedType1 = gameBoard[r1][c1]; 
    const swappedType2 = gameBoard[r2][c2]; 

    // Reset combo count for a player-initiated power-up combination
    comboCount = 0;

    // 1. Color Bomb (7) + Color Bomb (7) = Clear All
    if (swappedType1 === POWERUP_COLOR_BOMB && swappedType2 === POWERUP_COLOR_BOMB) {
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                tilesToClear.add(`${r}-${c}`);
            }
        }
    } 
    // 2. Color Bomb (7) + Line Blast (4/5) or Bomb (6) (THE MODIFIED LOGIC)
    else if (swappedType1 === POWERUP_COLOR_BOMB || swappedType2 === POWERUP_COLOR_BOMB) {
        
        // Determine the non-color bomb power-up type
        const powerupType = swappedType1 === POWERUP_COLOR_BOMB ? swappedType2 : swappedType1;
        
        // --- Find the MOST FREQUENT regular gem color on the board ---
        let colorCounts = {};
        let maxCount = 0;
        let targetGemType = -1; 

        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const type = gameBoard[r][c];
                if (type >= 0 && type < TILE_TYPES_COUNT) {
                    colorCounts[type] = (colorCounts[type] || 0) + 1;
                    if (colorCounts[type] > maxCount) {
                        maxCount = colorCounts[type];
                        targetGemType = type;
                    }
                }
            }
        }
        
        if (targetGemType === -1) {
            await clearTilesVisuals(new Set([`${r1}-${c1}`, `${r2}-${c2}`]), r1, c1, 2 * scoreIncrement * 2); 
            isProcessing = false;
            return;
        }

        // --- Conversion Phase (1/4th of the board) ---
        let convertedCount = 0;
        const TOTAL_TILES = BOARD_SIZE * BOARD_SIZE;
        const CONVERSION_LIMIT = Math.floor(TOTAL_TILES / 4); 
        
        // --- Determine the conversion type ---
        let conversionType = powerupType; // Default to the swapped power-up (e.g., Bomb)

        // Check if the swapped power-up is a Line Blast (Row or Column)
        const isLineBlastCombo = (powerupType === POWERUP_ROW || powerupType === POWERUP_COL);
        
        // Iterate and convert
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                
                if (gameBoard[r][c] === targetGemType && convertedCount < CONVERSION_LIMIT) {
                    
                    if (isLineBlastCombo) {
                        // MODIFICATION: Randomly assign Row or Column Blast (50/50 mix)
                        conversionType = Math.random() < 0.5 ? POWERUP_ROW : POWERUP_COL;
                    } 
                    // If it was a Bomb combo, conversionType remains POWERUP_BOMB
                    
                    gameBoard[r][c] = conversionType; 
                    convertedCount++;
                }
            }
        }
        
        // 3. Clear the two original power-up tiles
        gameBoard[r1][c1] = -1;
        gameBoard[r2][c2] = -1;
        
        // Visually clear the two original power-ups
        await clearTilesVisuals(new Set([`${r1}-${c1}`, `${r2}-${c2}`]), r1, c1, 2 * scoreIncrement * 2); 
        
        // --- RENDER & SETTLE the converted power-ups ---
        renderBoard(); 
        await applyGravity();
        await refillBoard();
        
        // --- Chain Reaction Phase ---
        // Activate the newly created power-ups after they have settled
        for (let r = BOARD_SIZE - 1; r >= 0; r--) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                const currentType = getTileType(r, c);

                if (currentType === POWERUP_ROW || currentType === POWERUP_COL) {
                    // activateLineBlast will handle its own clearing/gravity/refill/gameLoop check
                    await activateLineBlast(r, c); 
                } else if (currentType === POWERUP_BOMB) {
                    // activateBomb will handle its own clearing/gravity/refill/gameLoop check
                    await activateBomb(r, c);
                }
            }
        }
        
        // Final check and unlock after the massive chain reaction
        await gameLoop();
        isProcessing = false;
        return;
    }
    // 3. Line Blast (4/5) + Line Blast (4/5) = Cross Blast (2 rows and 2 columns)
    else if ((swappedType1 === POWERUP_ROW || swappedType1 === POWERUP_COL) && (swappedType2 === POWERUP_ROW || swappedType2 === POWERUP_COL)) {
        for (let col = 0; col < BOARD_SIZE; col++) {
            tilesToClear.add(`${r1}-${col}`); // Row 1
            tilesToClear.add(`${r2}-${col}`); // Row 2
        }
        for (let row = 0; row < BOARD_SIZE; row++) {
            tilesToClear.add(`${row}-${c1}`); // Col 1
            tilesToClear.add(`${row}-${c2}`); // Col 2
        }
    }
    // 4. Line Blast (4/5) + Bomb (6) = Giant Cross Blast (3 rows and 3 columns)
    else if ((swappedType1 >= POWERUP_ROW && swappedType1 <= POWERUP_BOMB) && (swappedType2 >= POWERUP_ROW && swappedType2 <= POWERUP_BOMB)) {
        // Clear 3 Rows centered on r1/r2
        for (let r = centerR - 1; r <= centerR + 1; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (r >= 0 && r < BOARD_SIZE) tilesToClear.add(`${r}-${c}`);
            }
        }
        // Clear 3 Columns centered on c1/c2
        for (let c = c1 - 1; c <= c1 + 1; c++) {
            for (let r = 0; r < BOARD_SIZE; r++) {
                if (c >= 0 && c < BOARD_SIZE) tilesToClear.add(`${r}-${c}`);
            }
        }
    }
    // 5. Bomb (6) + Bomb (6) = Super Bomb (5x5 area)
    else if (swappedType1 === POWERUP_BOMB && swappedType2 === POWERUP_BOMB) {
        for (let row = r1 - 2; row <= r1 + 2; row++) {
            for (let col = c1 - 2; col <= c1 + 2; col++) {
                if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) {
                    tilesToClear.add(`${row}-${col}`);
                }
            }
        }
    }


    // Ensure the two power-up tiles themselves are cleared (for combinations 1, 3, 4, 5)
    tilesToClear.add(`${r1}-${c1}`);
    tilesToClear.add(`${r2}-${c2}`);
    
    // Standard combination score update
    await clearTilesVisuals(tilesToClear, r1, c1, tilesToClear.size * scoreIncrement * 2); 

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

// --- findMatches (Updated for L/T-Shape and Powerup Priority) ---
function findMatches(r, c) {
    const targetType = getTileType(r, c);
    // Only check for matches on regular tiles
    if (targetType === null || targetType === -1 || targetType >= TILE_TYPES_COUNT) return []; 
    
    let h_matches = [];
    let v_matches = [];
    let allMatches = [];
    let powerup = null;
    let powerup_r = r;
    let powerup_c = c;

    // 1. Horizontal Check
    let h_temp = [{r, c}];
    let h_left = c - 1;
    while (h_left >= 0 && getTileType(r, h_left) === targetType) {
        h_temp.push({r, c: h_left});
        h_left--;
    }
    let h_right = c + 1;
    while (h_right < BOARD_SIZE && getTileType(r, h_right) === targetType) {
        h_temp.push({r, c: h_right});
        h_right++;
    }
    if (h_temp.length >= 3) h_matches = h_temp;

    // 2. Vertical Check
    let v_temp = [{r, c}];
    let v_up = r - 1;
    while (v_up >= 0 && getTileType(v_up, c) === targetType) {
        v_temp.push({r: v_up, c});
        v_up--;
    }
    let v_down = r + 1;
    while (v_down < BOARD_SIZE && getTileType(v_down, c) === targetType) {
        v_temp.push({r: v_down, c});
        v_down++;
    }
    if (v_temp.length >= 3) v_matches = v_temp;

    // --- Power-up Creation Logic ---

    // L- or T-Shape Check (Horizontal and Vertical overlap at r, c)
    if (h_matches.length >= 3 && v_matches.length >= 3) {
        powerup = POWERUP_BOMB; // 5 tiles forming L/T creates a Bomb
    } 
    // Match-5 Check (Highest Priority)
    else if (h_matches.length >= 5 || v_matches.length >= 5) {
        powerup = POWERUP_COLOR_BOMB; // Match-5 creates Color Bomb
    } 
    // Match-4 Check
    else if (h_matches.length === 4) {
        powerup = POWERUP_ROW; // Horizontal Match-4 creates Row Blast
    } 
    else if (v_matches.length === 4) {
        powerup = POWERUP_COL; // Vertical Match-4 creates Column Blast
    }

    // Collect all unique tiles from matches
    const matchMap = new Set();
    const collectMatches = (matches) => {
        matches.forEach(m => {
            const key = `${m.r}-${m.c}`;
            if (!matchMap.has(key)) {
                matchMap.add(key);
                allMatches.push(m);
            }
        });
    };
    
    collectMatches(h_matches);
    collectMatches(v_matches);
    
    if (allMatches.length === 0) return [];

    // Attach power-up data to the match array
    if (powerup) {
        allMatches.powerup = powerup;
        allMatches.powerup_r = powerup_r;
        allMatches.powerup_c = powerup_c;
    }

    return allMatches;
}


// --- findAndClearAllMatches (Updated for Combo Scoring) ---
async function findAndClearAllMatches() {
    let tilesToClear = new Set();
    let powerupToCreate = null; 
    
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const matches = findMatches(r, c);
            if (matches.length >= 3) {
                matches.forEach(m => tilesToClear.add(`${m.r}-${m.c}`));
                
                if (matches.powerup) {
                    // Prioritize highest power-up index (Color Bomb > Bomb > Col > Row)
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
    
    if (tilesToClear.size === 0) {
        comboCount = 0; // End combo chain if no matches found
        return false;
    }

    // COMBO CALCULATION
    let bonusPoints = comboCount * COMBO_BONUS * tilesToClear.size;
    let basePoints = tilesToClear.size * scoreIncrement;
    let totalPoints = basePoints + bonusPoints;

    // Find a tile near the center for floating text
    const keys = Array.from(tilesToClear);
    const [centerR, centerC] = keys[Math.floor(keys.length / 2)].split('-').map(Number);
    
    // 1. Visual Clear (Particles, Score Update, Floating Text, Hide Tiles)
    await clearTilesVisuals(tilesToClear, centerR, centerC, totalPoints);
    
    // 2. CREATE THE POWER-UP TILE at the designated spot
    if (powerupToCreate) {
        gameBoard[powerupToCreate.r][powerupToCreate.c] = powerupToCreate.type;
    }
    
    // 3. Gravity and Refill
    await applyGravity();
    await refillBoard();
    
    return true; 
}


// --- Gravity and Refill Logic (With Sync Improvement) ---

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
    // Wait slightly longer than the 0.25s animation for visual safety
    await new Promise(resolve => setTimeout(resolve, 320)); 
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
    // Wait slightly longer than the 0.3s animation for visual safety
    await new Promise(resolve => setTimeout(resolve, 350)); 
}

// --- Start the Game ---
initializeBoard();