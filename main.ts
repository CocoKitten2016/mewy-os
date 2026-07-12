namespace SpriteKind {
    export const EnemyBullet = SpriteKind.create()
    export const SnakeBody = SpriteKind.create()
}

enum App {
    Boot,
    Menu,
    Shooter,
    Maze,
    Snake,
    Dodger
}

const CELL = 6
const MAZE_CELLS_X = 9
const MAZE_CELLS_Y = 6

const SNAKE_CELL = 16
const SNAKE_COLS = 10
const SNAKE_ROWS = 7

let gridCols = MAZE_CELLS_X * 2 + 1
let gridRows = MAZE_CELLS_Y * 2 + 1

let currentApp = App.Boot
let menuItems: string[] = []
let selected = 0

let mazeGrid: number[][] = []
let mazePlayer: Sprite = null
let mazeGoal: Sprite = null
let mazeTimer = 0
let mazeBest = settings.readNumber("mazeBest")
if (mazeBest == 0) mazeBest = 9999

let shooterPlayer: Sprite = null
let shooterEnemy: Sprite = null
let shooterEnemyHP = 0

let prevX = 0
let prevY = 0

let snakeHead: Sprite = null
let snakeTail: Sprite[] = []
let snakeApple: Sprite = null
let snakeDirection = "r"
let lastMoveTime = 0
let timeBetweenMoves = 275

let dodgerPlayer: Sprite = null
let dodgerSpawnDelay = 900
let dodgerBulletSpeed = 30
let dodgerLastSpawn = 0

function gridToPixel(c: number, r: number) {
    let totalW = gridCols * CELL
    let totalH = gridRows * CELL
    let offsetX = Math.floor((160 - totalW) / 2)
    let offsetY = Math.floor((120 - totalH) / 2)
    return [offsetX + c * CELL + Math.floor(CELL / 2), offsetY + r * CELL + Math.floor(CELL / 2)]
}

function pixelToGrid(x: number, y: number) {
    let totalW = gridCols * CELL
    let totalH = gridRows * CELL
    let offsetX = Math.floor((160 - totalW) / 2)
    let offsetY = Math.floor((120 - totalH) / 2)
    return [Math.idiv(x - offsetX, CELL), Math.idiv(y - offsetY, CELL)]
}

function mazeCellBlockedAtPixel(x: number, y: number) {
    let cell = pixelToGrid(x, y)
    let c = cell[0]
    let r = cell[1]
    if (r < 0 || r >= gridRows || c < 0 || c >= gridCols) return true
    return mazeGrid[r][c] == 0
}

function initMazeGrid() {
    mazeGrid = []
    for (let r = 0; r < gridRows; r++) {
        mazeGrid[r] = []
        for (let c = 0; c < gridCols; c++) {
            mazeGrid[r][c] = 0
        }
    }
}

function destroyAllKinds() {
    sprites.destroyAllSpritesOfKind(SpriteKind.Player)
    sprites.destroyAllSpritesOfKind(SpriteKind.Enemy)
    sprites.destroyAllSpritesOfKind(SpriteKind.Projectile)
    sprites.destroyAllSpritesOfKind(SpriteKind.Food)
    sprites.destroyAllSpritesOfKind(SpriteKind.EnemyBullet)
    sprites.destroyAllSpritesOfKind(SpriteKind.SnakeBody)

    shooterPlayer = null
    shooterEnemy = null
    mazePlayer = null
    mazeGoal = null
    snakeHead = null
    snakeTail = []
    snakeApple = null
    dodgerPlayer = null
}

function carveMaze() {
    let stack: number[][] = []
    initMazeGrid()
    let rr = 1
    let cc = 1
    mazeGrid[rr][cc] = 1
    stack.push([rr, cc])

    while (stack.length > 0) {
        let neighbors: number[][] = []
        let top = stack[stack.length - 1]
        let t = top[0]
        let e = top[1]

        if (t - 2 > 0 && mazeGrid[t - 2][e] == 0) neighbors.push([t - 2, e])
        if (t + 2 < gridRows && mazeGrid[t + 2][e] == 0) neighbors.push([t + 2, e])
        if (e - 2 > 0 && mazeGrid[t][e - 2] == 0) neighbors.push([t, e - 2])
        if (e + 2 < gridCols && mazeGrid[t][e + 2] == 0) neighbors.push([t, e + 2])

        if (neighbors.length > 0) {
            let next = neighbors[randint(0, neighbors.length - 1)]
            let nr = next[0]
            let nc = next[1]
            mazeGrid[(t + nr) >> 1][(e + nc) >> 1] = 1
            mazeGrid[nr][nc] = 1
            stack.push([nr, nc])
        } else {
            stack.pop()
        }
    }
}

function drawMenu() {
    scene.setBackgroundColor(15)
    screen.fill(15)
    screen.printCenter("MEWY OS", 10, 1)

    for (let i = 0; i < menuItems.length; i++) {
        let yy = 34 + i * 16
        if (i == selected) screen.drawRect(18, yy - 4, 124, 14, 2)
        screen.print(menuItems[i], 30, yy, 1)
    }

    screen.printCenter("A = Select   B = Back", 110, 1)

    if (mazeBest != null && !(isNaN(mazeBest)) && mazeBest < 9999) {
        screen.printCenter("BEST MAZE: " + mazeBest + "s", 98, 1)
    }
}

function startShooter() {
    destroyAllKinds()
    currentApp = App.Shooter
    scene.setBackgroundColor(7)
    info.setScore(0)
    info.setLife(3)
    shooterEnemyHP = 3

    shooterPlayer = sprites.create(img`
        . 4 4 .
        4 4 4 4
        4 4 4 4
        . 4 4 .
    `, SpriteKind.Player)
    shooterPlayer.setPosition(20, 60)
    shooterPlayer.setStayInScreen(true)
    controller.moveSprite(shooterPlayer, 100, 100)

    shooterEnemy = sprites.create(img`
        . 2 2 .
        2 2 2 2
        2 2 2 2
        . 2 2 .
    `, SpriteKind.Enemy)
    shooterEnemy.setPosition(140, 60)
}

function startMaze() {
    destroyAllKinds()
    currentApp = App.Maze
    scene.setBackgroundColor(6)
    mazeTimer = 0
    carveMaze()

    let startPos = gridToPixel(1, 1)
    mazePlayer = sprites.create(img`
        . 7 7 .
        7 7 7 7
        7 7 7 7
        . 7 7 .
    `, SpriteKind.Player)
    mazePlayer.setPosition(startPos[0], startPos[1])
    controller.moveSprite(mazePlayer, 80, 80)
    mazePlayer.setStayInScreen(true)

    let exitR = gridRows - 2
    let exitC = gridCols - 2
    mazeGrid[exitR][exitC] = 1
    let exitPos = gridToPixel(exitC, exitR)

    mazeGoal = sprites.create(img`
        . 2 2 .
        2 2 2 2
        2 2 2 2
        . 2 2 .
    `, SpriteKind.Food)
    mazeGoal.setPosition(exitPos[0], exitPos[1])

    prevX = mazePlayer.x
    prevY = mazePlayer.y
}

function snakeCellToPixel(c: number, r: number) {
    return [8 + c * SNAKE_CELL, 8 + r * SNAKE_CELL]
}

function snakePixelToCellX(x: number) {
    return Math.idiv(x - 8, SNAKE_CELL)
}

function snakePixelToCellY(y: number) {
    return Math.idiv(y - 8, SNAKE_CELL)
}

function snakeOnCell(c: number, r: number) {
    if (!snakeHead) return false
    if (snakePixelToCellX(snakeHead.x) == c && snakePixelToCellY(snakeHead.y) == r) return true
    for (let seg of snakeTail) {
        if (snakePixelToCellX(seg.x) == c && snakePixelToCellY(seg.y) == r) return true
    }
    return false
}

function makeSnakeHeadImage() {
    return img`
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 f 7 7 7 7 7 7 f 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 f 7 7 7 7 7 7 f 7 7 7 7
        7 7 7 7 f f f f f f f f 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
    `
}

function makeSnakeBodyImage() {
    return img`
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7 7 7 7 7 7 7 7 7
    `
}

function makeSnakeAppleImage() {
    return img`
        . . 7 7 . .
        2 2 2 2 2 2
        2 2 2 2 2 2
        2 2 2 2 2 2
        2 2 2 2 2 2
        2 2 2 2 2 2
        2 2 2 2 2 2
    `
}

function spawnSnakeApple() {
    if (!snakeApple) {
        snakeApple = sprites.create(makeSnakeAppleImage(), SpriteKind.Food)
    }

    let tries = 0
    let c = 0
    let r = 0

    do {
        c = randint(0, SNAKE_COLS - 1)
        r = randint(0, SNAKE_ROWS - 1)
        tries += 1
    } while (snakeOnCell(c, r) && tries < 100)

    let pos = snakeCellToPixel(c, r)
    snakeApple.setPosition(pos[0], pos[1])
}

function growSnake() {
    let seg = sprites.create(makeSnakeBodyImage(), SpriteKind.SnakeBody)
    let px = snakeHead.x
    let py = snakeHead.y
    if (snakeTail.length > 0) {
        px = snakeTail[snakeTail.length - 1].x
        py = snakeTail[snakeTail.length - 1].y
    }
    seg.setPosition(px, py)
    snakeTail.push(seg)
}

function startSnake() {
    destroyAllKinds()
    currentApp = App.Snake
    scene.setBackgroundColor(0)
    info.setScore(0)

    snakeDirection = "r"
    lastMoveTime = game.runtime()
    snakeTail = []

    snakeHead = sprites.create(makeSnakeHeadImage(), SpriteKind.Player)
    let headPos = snakeCellToPixel(2, 2)
    snakeHead.setPosition(headPos[0], headPos[1])

    let first = sprites.create(makeSnakeBodyImage(), SpriteKind.SnakeBody)
    let firstPos = snakeCellToPixel(1, 2)
    first.setPosition(firstPos[0], firstPos[1])
    snakeTail.push(first)

    spawnSnakeApple()
}

function startDodger() {
    destroyAllKinds()
    currentApp = App.Dodger
    scene.setBackgroundColor(0)
    info.setScore(0)
    info.setLife(3)

    dodgerSpawnDelay = 900
    dodgerBulletSpeed = 30
    dodgerLastSpawn = game.runtime()

    dodgerPlayer = sprites.create(img`
        . . 7 7 7 7 . .
        . 7 7 7 7 7 7 .
        7 7 7 7 7 7 7 7
        7 7 7 7 7 7 7 7
        . 7 7 7 7 7 7 .
        . . 7 7 7 7 . .
    `, SpriteKind.Player)

    dodgerPlayer.setPosition(80, 110)
    dodgerPlayer.setStayInScreen(true)
    controller.moveSprite(dodgerPlayer, 120, 0)
}

function spawnDodgerBullet() {
    let bullet = sprites.create(img`
        . 1 .
        1 1 1
        . 1 .
    `, SpriteKind.EnemyBullet)

    bullet.setPosition(randint(10, 150), 0)
    bullet.vy = dodgerBulletSpeed
    bullet.setFlag(SpriteFlag.AutoDestroy, true)
    bullet.lifespan = 5000
}

function moveSnake() {
    if (currentApp != App.Snake || !snakeHead) return

    let prev: number[][] = []
    prev.push([snakeHead.x, snakeHead.y])
    for (let t of snakeTail) {
        prev.push([t.x, t.y])
    }

    for (let i = snakeTail.length - 1; i >= 0; i--) {
        snakeTail[i].setPosition(prev[i][0], prev[i][1])
    }

    if (snakeDirection == "u") {
        snakeHead.y += -SNAKE_CELL
    } else if (snakeDirection == "r") {
        snakeHead.x += SNAKE_CELL
    } else if (snakeDirection == "d") {
        snakeHead.y += SNAKE_CELL
    } else if (snakeDirection == "l") {
        snakeHead.x += -SNAKE_CELL
    }

    for (let seg of snakeTail) {
        if (snakeHead.overlapsWith(seg)) {
            game.over(false)
        }
    }

    if (snakeHead.x < 8 || snakeHead.x > 8 + (SNAKE_COLS - 1) * SNAKE_CELL || snakeHead.y < 8 || snakeHead.y > 8 + (SNAKE_ROWS - 1) * SNAKE_CELL) {
        game.over(false)
    }
}

controller.up.onEvent(ControllerButtonEvent.Pressed, function () {
    if (currentApp == App.Snake) {
        if (snakeDirection != "d") {
            snakeDirection = "u"
            moveSnake()
            lastMoveTime = game.runtime()
        }
        return
    }
    if (currentApp != App.Menu) return
    selected = (selected - 1 + menuItems.length) % menuItems.length
    drawMenu()
})

controller.down.onEvent(ControllerButtonEvent.Pressed, function () {
    if (currentApp == App.Snake) {
        if (snakeDirection != "u") {
            snakeDirection = "d"
            moveSnake()
            lastMoveTime = game.runtime()
        }
        return
    }
    if (currentApp != App.Menu) return
    selected = (selected + 1) % menuItems.length
    drawMenu()
})

controller.left.onEvent(ControllerButtonEvent.Pressed, function () {
    if (currentApp == App.Snake) {
        if (snakeDirection != "r") {
            snakeDirection = "l"
            moveSnake()
            lastMoveTime = game.runtime()
        }
        return
    }
})

controller.right.onEvent(ControllerButtonEvent.Pressed, function () {
    if (currentApp == App.Snake) {
        if (snakeDirection != "l") {
            snakeDirection = "r"
            moveSnake()
            lastMoveTime = game.runtime()
        }
        return
    }
})

controller.B.onEvent(ControllerButtonEvent.Pressed, function () {
    if (currentApp != App.Menu) {
        destroyAllKinds()
        currentApp = App.Menu
        drawMenu()
    }
})

controller.A.onEvent(ControllerButtonEvent.Pressed, function () {
    if (currentApp == App.Menu) {
        if (selected == 0) {
            startShooter()
        } else if (selected == 1) {
            startMaze()
        } else if (selected == 2) {
            startSnake()
        } else if (selected == 3) {
            startDodger()
        }
        return
    }

    if (currentApp == App.Shooter) {
        if (sprites.allOfKind(SpriteKind.Projectile).length < 5) {
            info.changeScoreBy(-1)
            let bullet = sprites.createProjectileFromSprite(img`
                . 1 .
                1 1 1
                . 1 .
            `, shooterPlayer, 160, 0)
            bullet.setFlag(SpriteFlag.AutoDestroy, true)
            bullet.lifespan = 1000
        }
        return
    }
})

sprites.onOverlap(SpriteKind.Player, SpriteKind.Enemy, function (pl, en) {
    if (currentApp == App.Shooter) {
        info.changeLifeBy(-1)
        scene.cameraShake(4, 200)
        pause(300)
        if (info.life() <= 0) game.over(false)
    } else if (currentApp == App.Snake) {
        game.over(false)
    }
})

sprites.onOverlap(SpriteKind.Player, SpriteKind.SnakeBody, function (pl, body) {
    if (currentApp == App.Snake) {
        game.over(false)
    }
})

sprites.onOverlap(SpriteKind.Player, SpriteKind.Food, function (sprite, otherSprite) {
    if (currentApp == App.Maze) {
        game.splash("TIME: " + mazeTimer + "s")
        if (mazeTimer < mazeBest) {
            mazeBest = mazeTimer
            settings.writeNumber("mazeBest", mazeBest)
            game.splash("NEW RECORD!")
        }
        destroyAllKinds()
        currentApp = App.Menu
        drawMenu()
    } else if (currentApp == App.Snake) {
        info.changeScoreBy(1)
        growSnake()
        spawnSnakeApple()
    }
})

sprites.onOverlap(SpriteKind.Projectile, SpriteKind.Player, function (proj, pl) {
    if (currentApp != App.Shooter) return

    if (proj.vx > 0) return

    proj.destroy()
    info.changeLifeBy(-1)
    if (info.life() <= 0) game.over(false)
})

sprites.onOverlap(SpriteKind.Projectile, SpriteKind.Enemy, function (proj, en) {
    if (currentApp == App.Shooter) {
        proj.destroy()
        shooterEnemyHP += -1
        info.changeScoreBy(1)
        if (shooterEnemyHP <= 0) {
            en.destroy(effects.disintegrate, 300)
            info.changeScoreBy(10)
            pause(200)
            shooterEnemy = sprites.create(img`
                . 2 2 .
                2 2 2 2
                2 2 2 2
                . 2 2 .
            `, SpriteKind.Enemy)
            shooterEnemy.setPosition(140, randint(20, 100))
            shooterEnemyHP = 3
        }
    }
})

sprites.onOverlap(SpriteKind.EnemyBullet, SpriteKind.Player, function (b, pl) {
    if (currentApp != App.Shooter && currentApp != App.Dodger) return
    b.destroy()
    info.changeLifeBy(-1)
    scene.cameraShake(3, 200)
    if (info.life() <= 0) game.over(false)
})

game.onPaint(function () {
    if (currentApp == App.Menu) {
        drawMenu()
    } else if (currentApp == App.Shooter) {
        screen.printCenter("SHOOTER", 8, 1)
        screen.print("Enemy HP: " + shooterEnemyHP, 2, 2, 1)
        screen.print("Score:" + info.score(), 2, 12, 1)
    } else if (currentApp == App.Maze) {
        scene.setBackgroundColor(6)

        let totalW = gridCols * CELL
        let totalH = gridRows * CELL
        let offsetX = Math.floor((160 - totalW) / 2)
        let offsetY = Math.floor((120 - totalH) / 2)

        for (let r = 0; r < gridRows; r++) {
            for (let c = 0; c < gridCols; c++) {
                if (mazeGrid[r][c] == 0) {
                    screen.fillRect(offsetX + c * CELL, offsetY + r * CELL, CELL, CELL, 8)
                }
            }
        }

        screen.print("TIME: " + mazeTimer + "s", 2, 2, 1)
        screen.print("BEST: " + mazeBest + "s", 2, 12, 1)

        let mapX = 110
        let mapY = 2
        let mapW = 46
        let mapH = 30
        screen.drawRect(mapX, mapY, mapW, mapH, 1)

        if (mazePlayer) {
            let px2 = mapX + Math.floor((mazePlayer.x / 160) * (mapW - 4)) + 1
            let py2 = mapY + Math.floor((mazePlayer.y / 120) * (mapH - 4)) + 1
            screen.fillRect(px2, py2, 2, 2, 7)
        }
        if (mazeGoal) {
            let gx = mapX + Math.floor((mazeGoal.x / 160) * (mapW - 4)) + 1
            let gy = mapY + Math.floor((mazeGoal.y / 120) * (mapH - 4)) + 1
            screen.fillRect(gx, gy, 2, 2, 2)
        }
    } else if (currentApp == App.Snake) {
        screen.print("SNAKE", 2, 2, 1)
        screen.print("Score: " + info.score(), 2, 12, 1)
        screen.print("Length: " + (snakeTail.length + 1), 2, 22, 1)
    } else if (currentApp == App.Dodger) {
        screen.print("DODGER", 2, 2, 1)
        screen.print("Life: " + info.life(), 2, 12, 1)
        screen.print("Score: " + info.score(), 2, 22, 1)
        screen.print("Dodge the bullets!", 2, 32, 1)
    }
})

game.onUpdate(function () {
    if (currentApp == App.Maze && mazePlayer) {
        prevX = mazePlayer.x
        prevY = mazePlayer.y
    }

    if (currentApp == App.Dodger && game.runtime() - dodgerLastSpawn >= dodgerSpawnDelay) {
        spawnDodgerBullet()
        dodgerLastSpawn = game.runtime()
    }
})

game.onUpdateInterval(1000, function () {
    if (currentApp == App.Maze) mazeTimer += 1

    if (currentApp == App.Dodger) {
        info.changeScoreBy(1)

        if (dodgerSpawnDelay > 250) {
            dodgerSpawnDelay += -25
        }

        if (dodgerBulletSpeed < 70) {
            dodgerBulletSpeed += 2
        }
    }
})

game.onUpdateInterval(20, function () {
    if (currentApp == App.Maze && mazePlayer) {
        let half = 2
        if (
            mazeCellBlockedAtPixel(mazePlayer.x - half, mazePlayer.y - half) ||
            mazeCellBlockedAtPixel(mazePlayer.x + half, mazePlayer.y - half) ||
            mazeCellBlockedAtPixel(mazePlayer.x - half, mazePlayer.y + half) ||
            mazeCellBlockedAtPixel(mazePlayer.x + half, mazePlayer.y + half)
        ) {
            mazePlayer.setPosition(prevX, prevY)
            return
        }
    }
})

game.onUpdateInterval(260, function () {
    if (currentApp != App.Shooter) return
    if (!shooterEnemy || !shooterPlayer) return
    shooterEnemy.vx = shooterPlayer.x < shooterEnemy.x ? -40 : 40
    shooterEnemy.vy = shooterPlayer.y < shooterEnemy.y ? -40 : 40
})

game.onUpdateInterval(900, function () {
    if (currentApp != App.Shooter) return
    if (!shooterEnemy || !shooterPlayer) return

    if (sprites.allOfKind(SpriteKind.EnemyBullet).length < 5) {
        let dx = shooterPlayer.x - shooterEnemy.x
        let dy = shooterPlayer.y - shooterEnemy.y
        let mag = Math.sqrt(dx * dx + dy * dy)
        if (mag == 0) return
        let speed = 90
        let vx = Math.round(dx / mag * speed)
        let vy = Math.round(dy / mag * speed)
        let bullet = sprites.createProjectileFromSprite(img`
            . 5 .
            5 5 5
            . 5 .
        `, shooterEnemy, vx, vy)
        bullet.setKind(SpriteKind.EnemyBullet)
        bullet.setFlag(SpriteFlag.AutoDestroy, true)
        bullet.lifespan = 1200
    }
})

forever(function () {
    if (currentApp == App.Snake && lastMoveTime + timeBetweenMoves <= game.runtime()) {
        moveSnake()
        lastMoveTime = game.runtime()
    }
})

menuItems = ["Shooter", "Maze", "Snake", "Dodger"]
currentApp = App.Menu
drawMenu()