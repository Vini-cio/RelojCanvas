'use strict'

/*
 * Fondo de cielo estrellado dibujado en un canvas a pantalla completa:
 * estrellas que titilan y, de vez en cuando, una estrella fugaz.
 * Con "reducir movimiento" se dibuja una sola vez, quieto.
 */
;(() => {
    const lienzo = document.getElementById('cielo')
    const ctx = lienzo.getContext('2d')
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    let estrellas = []
    let fugaz = null
    let proximaFugaz = 3
    let ancho = 0, alto = 0

    function preparar() {
        const escala = Math.min(window.devicePixelRatio || 1, 2)
        ancho = window.innerWidth
        alto = window.innerHeight
        lienzo.width = ancho * escala
        lienzo.height = alto * escala
        ctx.setTransform(escala, 0, 0, escala, 0, 0)

        // Más estrellas cuanto más grande la pantalla. Unas pocas, más brillantes y con color.
        const cantidad = Math.round((ancho * alto) / 3500)
        estrellas = Array.from({ length: cantidad }, () => {
            const grande = Math.random() < 0.06
            return {
                x: Math.random() * ancho,
                y: Math.random() * alto,
                r: grande ? 1.2 + Math.random() * 0.8 : 0.3 + Math.random() * 0.8,
                fase: Math.random() * Math.PI * 2,
                velocidad: 0.5 + Math.random() * 2,
                color: grande ? ['#ffffff', '#cfe3ff', '#ffe9c4'][Math.floor(Math.random() * 3)] : '#ffffff',
            }
        })
        if (quieto) dibujar(0)
    }

    function dibujarFondo() {
        const g = ctx.createLinearGradient(0, 0, 0, alto)
        g.addColorStop(0, '#070a1c')
        g.addColorStop(0.55, '#0e1233')
        g.addColorStop(1, '#1d1442')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, ancho, alto)

        // Una banda difusa, como una vía láctea.
        const banda = ctx.createRadialGradient(ancho * 0.7, alto * 0.25, 0, ancho * 0.7, alto * 0.25, Math.max(ancho, alto) * 0.6)
        banda.addColorStop(0, 'rgba(120, 110, 200, 0.16)')
        banda.addColorStop(1, 'rgba(120, 110, 200, 0)')
        ctx.fillStyle = banda
        ctx.fillRect(0, 0, ancho, alto)
    }

    function dibujar(t) {
        dibujarFondo()
        for (const e of estrellas) {
            ctx.globalAlpha = quieto ? 0.8 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * e.velocidad + e.fase))
            ctx.fillStyle = e.color
            ctx.beginPath()
            ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.globalAlpha = 1

        if (fugaz) {
            const { x, y, dx, dy, vida } = fugaz
            const cola = ctx.createLinearGradient(x, y, x - dx * 0.12, y - dy * 0.12)
            cola.addColorStop(0, `rgba(255, 255, 255, ${vida})`)
            cola.addColorStop(1, 'rgba(255, 255, 255, 0)')
            ctx.strokeStyle = cola
            ctx.lineWidth = 1.6
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.lineTo(x - dx * 0.12, y - dy * 0.12)
            ctx.stroke()
        }
    }

    let anterior = performance.now()

    function bucle(ahora) {
        const dt = Math.min((ahora - anterior) / 1000, 0.1)
        anterior = ahora

        proximaFugaz -= dt
        if (!fugaz && proximaFugaz <= 0) {
            const angulo = Math.PI * (0.15 + Math.random() * 0.15)
            const v = 700 + Math.random() * 400
            fugaz = { x: Math.random() * ancho * 0.8, y: Math.random() * alto * 0.4, dx: Math.cos(angulo) * v, dy: Math.sin(angulo) * v, vida: 1 }
            proximaFugaz = 6 + Math.random() * 8
        }
        if (fugaz) {
            fugaz.x += fugaz.dx * dt
            fugaz.y += fugaz.dy * dt
            fugaz.vida -= dt * 1.4
            if (fugaz.vida <= 0) fugaz = null
        }

        dibujar(ahora / 1000)
        requestAnimationFrame(bucle)
    }

    preparar()
    window.addEventListener('resize', preparar)
    if (!quieto) requestAnimationFrame(bucle)
})()
