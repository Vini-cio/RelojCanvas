'use strict'

/*
 * Reloj analógico en canvas. Cada instancia dibuja un reloj en su <canvas>, para la
 * hora local o para una zona horaria (por ejemplo "Asia/Tokyo"), con uno de los estilos.
 */

const VUELTA = Math.PI * 2

const ESTILOS_RELOJ = {
    clasico: {
        cara: '#f6f1e7',
        bisel: ['#e3c27d', '#8a6420'],
        marca: '#6b6658',
        marcaHora: '#23242c',
        numeros: 'todos',
        fuente: '600 {t}px Georgia, "Times New Roman", serif',
        colorNumeros: '#23242c',
        horas: '#1d2140',
        minutos: '#1d2140',
        segundos: '#c4162f',
        centro: '#1d2140',
        brillo: 0,
        ventanaFecha: true,
    },
    minimal: {
        cara: '#14161b',
        bisel: ['#30343e', '#1c1f26'],
        marca: '#4b505c',
        marcaHora: '#eef0f4',
        numeros: 'ninguno',
        horas: '#eef0f4',
        minutos: '#eef0f4',
        segundos: '#ff7a1a',
        centro: '#ff7a1a',
        brillo: 0,
        ventanaFecha: false,
    },
    neon: {
        cara: 'rgba(8, 10, 32, 0.7)',
        bisel: ['#22d3ee', '#a855f7'],
        marca: 'rgba(34, 211, 238, 0.35)',
        marcaHora: '#22d3ee',
        numeros: 'cuatro',
        fuente: '700 {t}px ui-monospace, "SF Mono", Menlo, monospace',
        colorNumeros: '#e879f9',
        horas: '#67e8f9',
        minutos: '#a5f3fc',
        segundos: '#f472b6',
        centro: '#f472b6',
        brillo: 1,
        ventanaFecha: false,
    },
}

// Hora "de pared" en una zona horaria. Se reutiliza un formateador por zona porque crearlos es caro.
const formateadores = new Map()

function horaEn(zona, fecha = new Date()) {
    if (!zona) {
        return {
            h: fecha.getHours(), m: fecha.getMinutes(), s: fecha.getSeconds(), ms: fecha.getMilliseconds(),
            dia: fecha.getDate(), mes: fecha.getMonth() + 1, anio: fecha.getFullYear(),
        }
    }
    let f = formateadores.get(zona)
    if (!f) {
        f = new Intl.DateTimeFormat('en-GB', {
            timeZone: zona, hourCycle: 'h23',
            year: 'numeric', month: 'numeric', day: 'numeric',
            hour: 'numeric', minute: 'numeric', second: 'numeric',
        })
        formateadores.set(zona, f)
    }
    const p = {}
    for (const { type, value } of f.formatToParts(fecha)) p[type] = value
    return {
        h: Number(p.hour) % 24, m: Number(p.minute), s: Number(p.second), ms: fecha.getMilliseconds(),
        dia: Number(p.day), mes: Number(p.month), anio: Number(p.year),
    }
}

class RelojAnalogico {
    /**
     * @param {HTMLCanvasElement} lienzo
     * @param {{zona?: string, estilo?: string, detalle?: boolean}} opciones
     *   detalle: false dibuja una versión simplificada (para relojes pequeños).
     */
    constructor(lienzo, opciones = {}) {
        this.lienzo = lienzo
        this.ctx = lienzo.getContext('2d')
        this.zona = opciones.zona || null
        this.estilo = opciones.estilo || 'clasico'
        this.detalle = opciones.detalle ?? true
        this.ajustar()
    }

    // Ajusta la resolución interna al tamaño en pantalla (nítido en pantallas retina).
    ajustar() {
        const caja = this.lienzo.getBoundingClientRect()
        const escala = Math.min(window.devicePixelRatio || 1, 2)
        const lado = Math.max(1, Math.round(Math.min(caja.width, caja.height) * escala))
        if (this.lienzo.width !== lado) {
            this.lienzo.width = lado
            this.lienzo.height = lado
        }
        this.lado = lado
    }

    dibujar(fecha = new Date()) {
        const ctx = this.ctx
        const L = this.lado
        const R = (L / 2) * 0.92
        const e = ESTILOS_RELOJ[this.estilo] || ESTILOS_RELOJ.clasico
        const t = horaEn(this.zona, fecha)

        // El segundero avanza de forma continua (con los milisegundos), no a saltos.
        const segundos = t.s + t.ms / 1000
        const minutos = t.m + segundos / 60
        const horas = (t.h % 12) + minutos / 60

        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, L, L)
        ctx.translate(L / 2, L / 2)

        this.dibujarCara(e, R)
        this.dibujarMarcas(e, R)
        if (this.detalle) this.dibujarNumeros(e, R)
        if (this.detalle && e.ventanaFecha) this.dibujarFecha(e, R, t.dia)

        this.dibujarAguja(e, (horas / 12) * VUELTA, R * 0.5, R * 0.085, e.horas)
        this.dibujarAguja(e, (minutos / 60) * VUELTA, R * 0.74, R * 0.06, e.minutos)
        this.dibujarSegundero(e, (segundos / 60) * VUELTA, R)
    }

    dibujarCara(e, R) {
        const ctx = this.ctx
        // Sombra (o resplandor en el estilo neón) bajo la esfera.
        ctx.save()
        ctx.shadowBlur = R * 0.12
        ctx.shadowColor = e.brillo ? e.bisel[0] : 'rgba(0, 0, 0, 0.55)'
        ctx.shadowOffsetY = e.brillo ? 0 : R * 0.03
        ctx.beginPath()
        ctx.arc(0, 0, R, 0, VUELTA)
        ctx.fillStyle = e.cara
        ctx.fill()
        ctx.restore()

        // Un brillo suave arriba a la izquierda para dar volumen.
        if (!e.brillo) {
            const luz = ctx.createRadialGradient(-R * 0.4, -R * 0.5, 0, -R * 0.4, -R * 0.5, R * 1.3)
            luz.addColorStop(0, 'rgba(255, 255, 255, 0.10)')
            luz.addColorStop(1, 'rgba(255, 255, 255, 0)')
            ctx.fillStyle = luz
            ctx.beginPath()
            ctx.arc(0, 0, R, 0, VUELTA)
            ctx.fill()
        }

        // Bisel con degradado.
        const bisel = ctx.createLinearGradient(-R, -R, R, R)
        bisel.addColorStop(0, e.bisel[0])
        bisel.addColorStop(1, e.bisel[1])
        ctx.save()
        if (e.brillo) {
            ctx.shadowBlur = R * 0.08
            ctx.shadowColor = e.bisel[0]
        }
        ctx.lineWidth = R * 0.055
        ctx.strokeStyle = bisel
        ctx.beginPath()
        ctx.arc(0, 0, R * 0.972, 0, VUELTA)
        ctx.stroke()
        ctx.restore()
    }

    dibujarMarcas(e, R) {
        const ctx = this.ctx
        ctx.save()
        ctx.lineCap = 'round'
        if (e.brillo) {
            ctx.shadowBlur = R * 0.04
            ctx.shadowColor = e.marcaHora
        }
        for (let i = 0; i < 60; i++) {
            const esHora = i % 5 === 0
            if (!this.detalle && !esHora) continue
            const angulo = (i / 60) * VUELTA
            const x = Math.sin(angulo), y = -Math.cos(angulo)
            const exterior = R * 0.89
            const interior = esHora ? R * (this.detalle ? 0.76 : 0.72) : R * 0.84
            ctx.strokeStyle = esHora ? e.marcaHora : e.marca
            ctx.lineWidth = esHora ? R * (this.detalle ? 0.028 : 0.05) : R * 0.009
            ctx.beginPath()
            ctx.moveTo(x * exterior, y * exterior)
            ctx.lineTo(x * interior, y * interior)
            ctx.stroke()
        }
        ctx.restore()
    }

    dibujarNumeros(e, R) {
        if (e.numeros === 'ninguno') return
        const ctx = this.ctx
        const lista = e.numeros === 'todos' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [12, 3, 6, 9]
        ctx.save()
        ctx.font = e.fuente.replace('{t}', Math.round(R * 0.15))
        ctx.fillStyle = e.colorNumeros
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (e.brillo) {
            ctx.shadowBlur = R * 0.06
            ctx.shadowColor = e.colorNumeros
        }
        for (const n of lista) {
            const angulo = (n / 12) * VUELTA
            ctx.fillText(String(n), Math.sin(angulo) * R * 0.62, -Math.cos(angulo) * R * 0.62 + R * 0.01)
        }
        ctx.restore()
    }

    // Ventanita con el día del mes, entre el centro y las 3.
    dibujarFecha(e, R, dia) {
        const ctx = this.ctx
        const w = R * 0.2, h = R * 0.14, x = R * 0.3, y = -h / 2
        ctx.save()
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = e.bisel[1]
        ctx.lineWidth = R * 0.012
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, R * 0.02)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = e.colorNumeros
        ctx.font = `700 ${Math.round(R * 0.1)}px ui-sans-serif, system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(dia), x + w / 2, y + h / 2 + R * 0.005)
        ctx.restore()
    }

    // Aguja con forma de lanza: ancha en la base, fina en la punta.
    dibujarAguja(e, angulo, largo, ancho, color) {
        const ctx = this.ctx
        ctx.save()
        ctx.rotate(angulo)
        ctx.shadowBlur = e.brillo ? ancho * 1.4 : ancho * 0.8
        ctx.shadowColor = e.brillo ? color : 'rgba(0, 0, 0, 0.35)'
        ctx.shadowOffsetX = e.brillo ? 0 : ancho * 0.25
        ctx.shadowOffsetY = e.brillo ? 0 : ancho * 0.35
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(-ancho / 2, largo * 0.14)
        ctx.lineTo(-ancho * 0.42, -largo * 0.7)
        ctx.lineTo(0, -largo)
        ctx.lineTo(ancho * 0.42, -largo * 0.7)
        ctx.lineTo(ancho / 2, largo * 0.14)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
    }

    // Segundero fino con contrapeso circular, y el tapón central encima de todo.
    dibujarSegundero(e, angulo, R) {
        const ctx = this.ctx
        ctx.save()
        ctx.rotate(angulo)
        ctx.strokeStyle = e.segundos
        ctx.fillStyle = e.segundos
        ctx.lineCap = 'round'
        ctx.shadowBlur = e.brillo ? R * 0.05 : R * 0.02
        ctx.shadowColor = e.brillo ? e.segundos : 'rgba(0, 0, 0, 0.3)'
        ctx.lineWidth = R * (this.detalle ? 0.016 : 0.03)
        ctx.beginPath()
        ctx.moveTo(0, R * 0.2)
        ctx.lineTo(0, -R * 0.84)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(0, R * 0.14, R * 0.035, 0, VUELTA)
        ctx.fill()
        ctx.restore()

        ctx.beginPath()
        ctx.arc(0, 0, R * 0.045, 0, VUELTA)
        ctx.fillStyle = e.centro
        ctx.fill()
        ctx.beginPath()
        ctx.arc(0, 0, R * 0.015, 0, VUELTA)
        ctx.fillStyle = e.brillo ? '#fff' : e.cara
        ctx.fill()
    }
}
