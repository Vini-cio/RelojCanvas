# Reloj

Reloj analógico dibujado en **canvas**, con relojes mundiales, cronómetro y temporizador. HTML, CSS y JavaScript sin librerías.

**[▶ Abrir el reloj](https://vini-cio.github.io/RelojCanvas/)**

![Reloj clásico con la hora y la fecha](docs/reloj.png)

| Estilo neón | Relojes mundiales | Cronómetro |
| --- | --- | --- |
| ![Estilo neón](docs/neon.png) | ![Relojes mundiales](docs/mundo.png) | ![Cronómetro con vueltas](docs/cronometro.png) |

## Qué incluye

**Reloj**
- Esfera dibujada en canvas: marcas de minutos, agujas con forma de lanza y segundero que se desliza de forma continua.
- Tres estilos: **clásico** (con ventana del día del mes), **minimalista** y **neón**. La elección se recuerda.
- Hora digital en formato de 24 o de 12 horas, y fecha completa en español ("Jueves, 17 de diciembre de 2026").
- Número de semana ISO, día del año y zona horaria con su desfase respecto a UTC.
- Nítido en pantallas retina y adaptado al móvil.

**Mundo**
- Relojes de otras ciudades con su hora, si allí es de día o de noche, la diferencia contigo (también medias horas, como Nueva Delhi) y si allí ya es "mañana" o todavía "ayer".
- Puedes añadir y quitar ciudades (hasta 8); la lista se guarda.

**Cronómetro**
- Precisión de centésimas y anillo que da una vuelta por minuto.
- Registro de vueltas, con la más rápida y la más lenta marcadas.
- Atajos: `Espacio` iniciar o pausar, `V` vuelta, `R` reiniciar.

**Temporizador**
- Minutos y segundos a elegir, o accesos rápidos de 1, 3, 5, 10 y 25 minutos.
- Anillo de progreso y cuenta atrás en el título de la pestaña.
- Al terminar suena una alarma (generada con Web Audio), también con la pestaña en segundo plano.

**Fondo**
- Cielo estrellado animado, dibujado con código, con estrellas que titilan y alguna estrella fugaz.
- Respeta `prefers-reduced-motion`.

## Ejecutarlo en local

```bash
git clone https://github.com/Vini-cio/RelojCanvas.git
cd RelojCanvas
open index.html        # macOS · en Linux: xdg-open index.html
```

## Estructura

```
index.html     página y pestañas
estilos.css    diseño (tarjetas translúcidas, anillos, estilos)
js/reloj.js    clase RelojAnalogico: dibuja un reloj en un canvas, en cualquier zona horaria
js/app.js      pestañas, relojes mundiales, cronómetro, temporizador y preferencias
js/cielo.js    fondo de cielo estrellado
```

`RelojAnalogico` se puede reutilizar por separado:

```js
const reloj = new RelojAnalogico(document.querySelector('canvas'), { zona: 'Asia/Tokyo', estilo: 'neon' })
function bucle() { reloj.dibujar(); requestAnimationFrame(bucle) }
bucle()
```

## Licencia

[MIT](LICENSE) © Vini-cio
