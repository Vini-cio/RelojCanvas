'use strict'

/*
 * Interfaz: pestañas, reloj principal, relojes mundiales, cronómetro y temporizador.
 * Las preferencias (estilo, formato 24 h y ciudades) se guardan en el navegador.
 */

// ---------- Almacenamiento (puede no estar disponible) ----------

const preferencias = {
    leer(clave, porDefecto) {
        try {
            const valor = localStorage.getItem(`reloj.${clave}`)
            return valor === null ? porDefecto : JSON.parse(valor)
        } catch { return porDefecto }
    },
    guardar(clave, valor) {
        try { localStorage.setItem(`reloj.${clave}`, JSON.stringify(valor)) } catch { /* sin almacenamiento */ }
    },
}

const $ = (sel) => document.querySelector(sel)
const dos = (n) => String(n).padStart(2, '0')

// ---------- Estado ----------

const estado = {
    estilo: preferencias.leer('estilo', 'clasico'),
    formato24: preferencias.leer('formato24', true),
    ciudades: preferencias.leer('ciudades', ['Europe/Madrid', 'America/Mexico_City', 'America/New_York', 'Asia/Tokyo']),
    panel: 'reloj',
}
if (!ESTILOS_RELOJ[estado.estilo]) estado.estilo = 'clasico'

// ---------- Pestañas ----------

const pestanas = [...document.querySelectorAll('[role="tab"]')]

function mostrarPanel(nombre, enfocar = false) {
    if (!pestanas.some((p) => p.dataset.panel === nombre)) nombre = 'reloj'
    estado.panel = nombre
    for (const p of pestanas) {
        const activa = p.dataset.panel === nombre
        p.setAttribute('aria-selected', String(activa))
        p.tabIndex = activa ? 0 : -1
        if (activa && enfocar) p.focus()
        document.getElementById(p.getAttribute('aria-controls')).hidden = !activa
    }
    if (location.hash.slice(1) !== nombre) history.replaceState(null, '', `#${nombre}`)
    // Los canvas ocultos miden 0: hay que ajustarlos al mostrarse.
    requestAnimationFrame(ajustarRelojes)
}

for (const p of pestanas) p.addEventListener('click', () => mostrarPanel(p.dataset.panel))

// Flechas izquierda/derecha para moverse entre pestañas (patrón de accesibilidad para tabs).
document.querySelector('.pestanas').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = pestanas.findIndex((p) => p.dataset.panel === estado.panel)
    const siguiente = (i + (e.key === 'ArrowRight' ? 1 : -1) + pestanas.length) % pestanas.length
    mostrarPanel(pestanas[siguiente].dataset.panel, true)
})

// ---------- Reloj principal ----------

const relojPrincipal = new RelojAnalogico($('#reloj-principal'), { estilo: estado.estilo })
const elHora = $('#hora')
const elFecha = $('#fecha')
const elExtra = $('#extra')

const zonaLocal = Intl.DateTimeFormat().resolvedOptions().timeZone
const formatoFecha = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
let formatoHora

function crearFormatoHora() {
    formatoHora = new Intl.DateTimeFormat('es', {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: !estado.formato24,
    })
}
crearFormatoHora()

// Hora con el "a. m./p. m." aparte, en pequeño (en formato 24 h no hay dayPeriod).
function horaHtml(formato, fecha) {
    let hora = '', periodo = ''
    for (const { type, value } of formato.formatToParts(fecha)) {
        if (type === 'dayPeriod') periodo = value
        else hora += value
    }
    const limpia = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    return periodo ? `${limpia(hora.trim())}<small>${limpia(periodo)}</small>` : limpia(hora)
}

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1)

// Número de semana ISO (la semana empieza en lunes; la semana 1 contiene el primer jueves del año).
function semanaISO(fecha) {
    const d = new Date(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()))
    const diaSemana = d.getUTCDay() || 7
    d.setUTCDate(d.getUTCDate() + 4 - diaSemana)
    const inicioAnio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
    return Math.ceil(((d - inicioAnio) / 86400000 + 1) / 7)
}

function diaDelAnio(fecha) {
    const inicio = new Date(fecha.getFullYear(), 0, 0)
    return Math.round((new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) - inicio) / 86400000)
}

function textoDesfase(minutos) {
    const signo = minutos < 0 ? '−' : '+'
    const abs = Math.abs(minutos)
    const h = Math.floor(abs / 60), m = abs % 60
    return `${signo}${h}${m ? `:${dos(m)}` : ''}`
}

let ultimoSegundo = -1

function actualizarDigital(ahora) {
    const segundo = Math.floor(ahora.getTime() / 1000)
    if (segundo === ultimoSegundo) return
    ultimoSegundo = segundo

    elHora.innerHTML = horaHtml(formatoHora, ahora)
    elFecha.textContent = mayuscula(formatoFecha.format(ahora))
    const utc = textoDesfase(-ahora.getTimezoneOffset())
    elExtra.textContent = `Semana ${semanaISO(ahora)} · Día ${diaDelAnio(ahora)} del año · ${zonaLocal.replace(/_/g, ' ')} (UTC${utc})`
}

// ---------- Estilo y formato ----------

const botonesEstilo = [...document.querySelectorAll('[data-estilo]')].filter((b) => b.tagName === 'BUTTON')

function aplicarEstilo(estilo) {
    estado.estilo = estilo
    preferencias.guardar('estilo', estilo)
    document.body.dataset.estilo = estilo
    relojPrincipal.estilo = estilo
    for (const r of relojesMundo) r.reloj.estilo = estilo
    for (const b of botonesEstilo) b.setAttribute('aria-checked', String(b.dataset.estilo === estilo))
}

for (const b of botonesEstilo) b.addEventListener('click', () => aplicarEstilo(b.dataset.estilo))

const casilla24 = $('#formato24')
casilla24.checked = estado.formato24
casilla24.addEventListener('change', () => {
    estado.formato24 = casilla24.checked
    preferencias.guardar('formato24', estado.formato24)
    crearFormatoHora()
    ultimoSegundo = -1
    ultimoSegundoMundo = -1
})

// ---------- Relojes mundiales ----------

const CIUDADES = {
    'Europe/Madrid': 'Madrid',
    'Europe/London': 'Londres',
    'Europe/Paris': 'París',
    'Europe/Berlin': 'Berlín',
    'Europe/Moscow': 'Moscú',
    'Africa/Cairo': 'El Cairo',
    'Asia/Dubai': 'Dubái',
    'Asia/Kolkata': 'Nueva Delhi',
    'Asia/Shanghai': 'Pekín',
    'Asia/Tokyo': 'Tokio',
    'Australia/Sydney': 'Sídney',
    'Pacific/Auckland': 'Auckland',
    'Pacific/Honolulu': 'Honolulu',
    'America/Los_Angeles': 'Los Ángeles',
    'America/Mexico_City': 'Ciudad de México',
    'America/Chicago': 'Chicago',
    'America/New_York': 'Nueva York',
    'America/Bogota': 'Bogotá',
    'America/Lima': 'Lima',
    'America/Guayaquil': 'Guayaquil',
    'America/Caracas': 'Caracas',
    'America/Santiago': 'Santiago de Chile',
    'America/Argentina/Buenos_Aires': 'Buenos Aires',
    'America/Sao_Paulo': 'São Paulo',
}
const MAX_CIUDADES = 8

estado.ciudades = estado.ciudades.filter((z) => CIUDADES[z])
const contenedorMundo = $('#mundo')
const selectCiudad = $('#select-ciudad')
let relojesMundo = []
let ultimoSegundoMundo = -1

function pintarMundo() {
    contenedorMundo.replaceChildren()
    relojesMundo = estado.ciudades.map((zona) => {
        const tarjeta = document.createElement('article')
        tarjeta.className = 'tarjeta ciudad'
        tarjeta.innerHTML = `
            <canvas class="ciudad__reloj" aria-hidden="true"></canvas>
            <div class="ciudad__datos">
                <h2 class="ciudad__nombre"></h2>
                <p class="ciudad__hora"></p>
                <p class="ciudad__desfase"></p>
            </div>
            <button class="ciudad__quitar" aria-label="Quitar">✕</button>`
        tarjeta.querySelector('.ciudad__nombre').textContent = CIUDADES[zona]
        tarjeta.querySelector('.ciudad__quitar').setAttribute('aria-label', `Quitar ${CIUDADES[zona]}`)
        tarjeta.querySelector('.ciudad__quitar').addEventListener('click', () => {
            estado.ciudades = estado.ciudades.filter((z) => z !== zona)
            preferencias.guardar('ciudades', estado.ciudades)
            pintarMundo()
        })
        contenedorMundo.append(tarjeta)
        return {
            zona,
            reloj: new RelojAnalogico(tarjeta.querySelector('canvas'), { zona, estilo: estado.estilo, detalle: false }),
            hora: tarjeta.querySelector('.ciudad__hora'),
            desfase: tarjeta.querySelector('.ciudad__desfase'),
            formato: null,
        }
    })
    if (!relojesMundo.length) {
        contenedorMundo.innerHTML = '<p class="tarjeta vacio">No hay ciudades. Añade alguna abajo.</p>'
    }

    // El desplegable solo ofrece las ciudades que aún no están.
    const disponibles = Object.entries(CIUDADES)
        .filter(([zona]) => !estado.ciudades.includes(zona))
        .sort((a, b) => a[1].localeCompare(b[1], 'es'))
    selectCiudad.replaceChildren(...disponibles.map(([zona, nombre]) => new Option(nombre, zona)))
    const lleno = estado.ciudades.length >= MAX_CIUDADES || !disponibles.length
    selectCiudad.disabled = lleno
    $('#form-ciudad button').disabled = lleno
    ultimoSegundoMundo = -1
    requestAnimationFrame(ajustarRelojes)
}

$('#form-ciudad').addEventListener('submit', (e) => {
    e.preventDefault()
    if (!selectCiudad.value) return
    estado.ciudades.push(selectCiudad.value)
    preferencias.guardar('ciudades', estado.ciudades)
    pintarMundo()
})

function actualizarMundo(ahora) {
    for (const r of relojesMundo) r.reloj.dibujar(ahora)

    const segundo = Math.floor(ahora.getTime() / 1000)
    if (segundo === ultimoSegundoMundo) return
    ultimoSegundoMundo = segundo

    const local = horaEn(null, ahora)
    const localUTC = Date.UTC(local.anio, local.mes - 1, local.dia, local.h, local.m)
    for (const r of relojesMundo) {
        r.formato ||= new Intl.DateTimeFormat('es', { timeZone: r.zona, hour: '2-digit', minute: '2-digit', hour12: !estado.formato24 })
        if (r.formato.resolvedOptions().hour12 === estado.formato24) {
            r.formato = new Intl.DateTimeFormat('es', { timeZone: r.zona, hour: '2-digit', minute: '2-digit', hour12: !estado.formato24 })
        }
        const t = horaEn(r.zona, ahora)
        const diferencia = Math.round((Date.UTC(t.anio, t.mes - 1, t.dia, t.h, t.m) - localUTC) / 60000)
        const icono = t.h >= 7 && t.h < 19 ? '☀️' : '🌙'   // aproximado: de día de 7:00 a 19:00
        let dia = ''
        const dz = Date.UTC(t.anio, t.mes - 1, t.dia), dl = Date.UTC(local.anio, local.mes - 1, local.dia)
        if (dz > dl) dia = ' · mañana'
        if (dz < dl) dia = ' · ayer'
        r.hora.innerHTML = `${icono} ${horaHtml(r.formato, ahora)}`
        r.desfase.textContent = diferencia === 0 ? `Tu misma hora${dia}` : `${textoDesfase(diferencia)} h respecto a ti${dia}`
    }
}

function ajustarRelojes() {
    relojPrincipal.ajustar()
    for (const r of relojesMundo) r.reloj.ajustar()
}

window.addEventListener('resize', ajustarRelojes)

// ---------- Sonido (para el temporizador) ----------

let audio = null

function pitido(retraso = 0, frecuencia = 880) {
    try {
        audio ||= new (window.AudioContext || window.webkitAudioContext)()
        if (audio.state === 'suspended') audio.resume()
        const t = audio.currentTime + retraso
        const osc = audio.createOscillator()
        const vol = audio.createGain()
        osc.type = 'sine'
        osc.frequency.value = frecuencia
        vol.gain.setValueAtTime(0.0001, t)
        vol.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
        vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
        osc.connect(vol).connect(audio.destination)
        osc.start(t)
        osc.stop(t + 0.3)
    } catch { /* sin audio */ }
}

// ---------- Cronómetro ----------

const crono = { corriendo: false, inicio: 0, acumulado: 0, vueltas: [] }
const elCrono = $('#crono-tiempo')
const anilloCrono = $('#crono-anillo')
const btnCronoInicio = $('#crono-inicio')
const btnCronoVuelta = $('#crono-vuelta')
const btnCronoReiniciar = $('#crono-reiniciar')
const listaVueltas = $('#vueltas')

const tiempoCrono = () => crono.acumulado + (crono.corriendo ? performance.now() - crono.inicio : 0)

function formatoCrono(ms, conHtml = true) {
    const total = Math.floor(ms / 10)
    const cs = total % 100
    const s = Math.floor(total / 100) % 60
    const m = Math.floor(total / 6000) % 60
    const h = Math.floor(total / 360000)
    const base = h ? `${h}:${dos(m)}:${dos(s)}` : `${dos(m)}:${dos(s)}`
    return conHtml ? `${base}<small>.${dos(cs)}</small>` : `${base}.${dos(cs)}`
}

function cronoBotones() {
    btnCronoInicio.textContent = crono.corriendo ? 'Pausar' : (tiempoCrono() > 0 ? 'Seguir' : 'Iniciar')
    btnCronoInicio.classList.toggle('boton--pausa', crono.corriendo)
    btnCronoVuelta.disabled = !crono.corriendo
    btnCronoReiniciar.disabled = crono.corriendo || tiempoCrono() === 0
}

function cronoAlternar() {
    if (crono.corriendo) {
        crono.acumulado += performance.now() - crono.inicio
        crono.corriendo = false
    } else {
        crono.inicio = performance.now()
        crono.corriendo = true
    }
    cronoBotones()
}

function cronoVuelta() {
    if (!crono.corriendo) return
    const total = tiempoCrono()
    const anterior = crono.vueltas.length ? crono.vueltas[0].total : 0
    crono.vueltas.unshift({ total, parcial: total - anterior })
    pintarVueltas()
}

function cronoReiniciar() {
    if (crono.corriendo) return
    crono.acumulado = 0
    crono.vueltas = []
    pintarVueltas()
    pintarCrono()
    cronoBotones()
}

// Con 3 vueltas o más se marcan la más rápida y la más lenta.
function pintarVueltas() {
    listaVueltas.hidden = crono.vueltas.length === 0
    const parciales = crono.vueltas.map((v) => v.parcial)
    const mejor = Math.min(...parciales), peor = Math.max(...parciales)
    listaVueltas.replaceChildren(...crono.vueltas.map((v, i) => {
        const li = document.createElement('li')
        const n = crono.vueltas.length - i
        if (crono.vueltas.length >= 3 && v.parcial === mejor) li.className = 'mejor'
        if (crono.vueltas.length >= 3 && v.parcial === peor) li.className = 'peor'
        li.innerHTML = `<span>Vuelta ${n}</span><span>${formatoCrono(v.parcial, false)}</span><span>${formatoCrono(v.total, false)}</span>`
        return li
    }))
}

function pintarCrono() {
    const ms = tiempoCrono()
    elCrono.innerHTML = formatoCrono(ms)
    anilloCrono.style.setProperty('--p', ((ms % 60000) / 60000).toFixed(4))
}

btnCronoInicio.addEventListener('click', cronoAlternar)
btnCronoVuelta.addEventListener('click', cronoVuelta)
btnCronoReiniciar.addEventListener('click', cronoReiniciar)

// ---------- Temporizador ----------

const temp = { estado: 'parado', duracion: 5 * 60000, fin: 0, restante: 5 * 60000, aviso: null, repeticion: null }
const elTemp = $('#temp-tiempo')
const anilloTemp = $('#temp-anillo')
const inputMin = $('#temp-min')
const inputSeg = $('#temp-seg')
const btnTempInicio = $('#temp-inicio')
const btnTempReiniciar = $('#temp-reiniciar')
const tituloOriginal = document.title

function formatoTemp(ms) {
    const total = Math.ceil(ms / 1000)
    const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60
    return h ? `${h}:${dos(m)}:${dos(s)}` : `${dos(m)}:${dos(s)}`
}

function duracionElegida() {
    const m = Math.max(0, Math.min(599, Math.floor(Number(inputMin.value) || 0)))
    const s = Math.max(0, Math.min(59, Math.floor(Number(inputSeg.value) || 0)))
    return (m * 60 + s) * 1000
}

function restanteTemp() {
    return temp.estado === 'corriendo' ? Math.max(0, temp.fin - performance.now()) : temp.restante
}

function tempBotones() {
    const textos = { parado: 'Iniciar', corriendo: 'Pausar', pausado: 'Seguir', sonando: 'Detener' }
    btnTempInicio.textContent = textos[temp.estado]
    btnTempInicio.classList.toggle('boton--pausa', temp.estado === 'corriendo')
    btnTempReiniciar.disabled = temp.estado === 'parado'
    $('#temp-config').classList.toggle('bloqueado', temp.estado !== 'parado')
    inputMin.disabled = inputSeg.disabled = temp.estado !== 'parado'
    anilloTemp.classList.toggle('sonando', temp.estado === 'sonando')
}

function tempIniciar() {
    if (temp.estado === 'parado') {
        temp.duracion = duracionElegida()
        temp.restante = temp.duracion
        if (temp.duracion === 0) return
    }
    temp.fin = performance.now() + temp.restante
    temp.estado = 'corriendo'
    // Un setTimeout además del bucle: así suena aunque la pestaña esté en segundo plano.
    clearTimeout(temp.aviso)
    temp.aviso = setTimeout(tempTerminar, temp.restante)
    tempBotones()
}

function tempPausar() {
    temp.restante = restanteTemp()
    temp.estado = 'pausado'
    clearTimeout(temp.aviso)
    tempBotones()
}

function tempTerminar() {
    if (temp.estado !== 'corriendo') return
    temp.estado = 'sonando'
    temp.restante = 0
    let veces = 0
    const sonar = () => {
        for (let i = 0; i < 3; i++) pitido(i * 0.18, 988)
        if (++veces >= 6) tempDetener()
    }
    sonar()
    temp.repeticion = setInterval(sonar, 1200)
    document.title = '⏰ ¡Tiempo! · Reloj'
    tempBotones()
    pintarTemp()
}

function tempDetener() {
    clearInterval(temp.repeticion)
    clearTimeout(temp.aviso)
    temp.estado = 'parado'
    temp.restante = duracionElegida()
    document.title = tituloOriginal
    tempBotones()
    pintarTemp()
}

btnTempInicio.addEventListener('click', () => {
    pitido(0, 1)   // desbloquea el audio con este clic, en silencio, para que la alarma pueda sonar luego
    if (temp.estado === 'corriendo') tempPausar()
    else if (temp.estado === 'sonando') tempDetener()
    else tempIniciar()
})

btnTempReiniciar.addEventListener('click', tempDetener)

for (const input of [inputMin, inputSeg]) {
    input.addEventListener('input', () => {
        if (temp.estado !== 'parado') return
        temp.restante = duracionElegida()
        pintarTemp()
    })
}

$('#temp-rapidos').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-min]')
    if (!chip || temp.estado !== 'parado') return
    inputMin.value = chip.dataset.min
    inputSeg.value = 0
    temp.restante = duracionElegida()
    pintarTemp()
})

function pintarTemp() {
    const ms = restanteTemp()
    elTemp.textContent = formatoTemp(ms)
    const base = temp.estado === 'parado' ? Math.max(ms, 1) : temp.duracion
    anilloTemp.style.setProperty('--p', (ms / base).toFixed(4))
    if (temp.estado === 'corriendo') document.title = `${formatoTemp(ms)} · Temporizador`
}

// ---------- Atajos de teclado del cronómetro ----------

document.addEventListener('keydown', (e) => {
    if (estado.panel !== 'crono' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.target.closest('input, select, button, [role="tab"]') && e.code === 'Space') return
    if (e.code === 'Space') { e.preventDefault(); cronoAlternar() }
    if (e.code === 'KeyV') cronoVuelta()
    if (e.code === 'KeyR') cronoReiniciar()
})

// ---------- Bucle de dibujo ----------

function bucle() {
    const ahora = new Date()
    if (estado.panel === 'reloj') {
        relojPrincipal.dibujar(ahora)
        actualizarDigital(ahora)
    }
    if (estado.panel === 'mundo') actualizarMundo(ahora)
    if (estado.panel === 'crono' && crono.corriendo) pintarCrono()
    if (temp.estado === 'corriendo') {
        pintarTemp()
        if (restanteTemp() <= 0) tempTerminar()
    }
    requestAnimationFrame(bucle)
}

// ---------- Arranque ----------

aplicarEstilo(estado.estilo)
pintarMundo()
pintarCrono()
cronoBotones()
temp.restante = duracionElegida()
pintarTemp()
tempBotones()
mostrarPanel(location.hash.slice(1) || 'reloj')
window.addEventListener('hashchange', () => mostrarPanel(location.hash.slice(1)))
requestAnimationFrame(bucle)
