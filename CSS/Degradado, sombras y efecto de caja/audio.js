/* ==========================================================================
   LECTURA EN VOZ ALTA
   Objetivo: leer la página completa con la voz del navegador (Web Speech API),
   empezando por el título, y poder pausar, reanudar, adelantar o atrasar una
   frase, saltar de capítulo y reiniciar.
   ========================================================================== */


/* --------------------------------------------------------------------------
   ELEMENTOS DE LA PÁGINA
   Guardamos en constantes los botones y textos del reproductor.
   -------------------------------------------------------------------------- */
const voz = window.speechSynthesis;
const botonReproducir = document.getElementById("reproducir");
const textoReproducir = document.getElementById("textoReproducir");
const estadoTitulo = document.getElementById("estadoTitulo");
const estadoTexto = document.getElementById("estadoTexto");
const barra = document.getElementById("barra");
const velocidad = document.getElementById("velocidad");
const tipoVoz = document.getElementById("tipoVoz");
const capitulos = [...document.querySelectorAll(".caja")];


/* --------------------------------------------------------------------------
   LISTA DE FRASES
   Recorremos la página en orden y la partimos en frases. Cada frase recuerda
   a qué elemento pertenece (para resaltarlo) y a qué capítulo (-1 = portada).
   -------------------------------------------------------------------------- */
const frases = [];

function partirEnFrases(texto) {
    // Corta después de punto, signo de interrogación o exclamación
    return texto.split(/(?<=[.!?…])\s+/).map(f => f.trim()).filter(f => f !== "");
}

function agregar(elemento, capitulo) {
    for (const frase of partirEnFrases(elemento.textContent)) {
        frases.push({ elemento: elemento, capitulo: capitulo, texto: frase });
    }
}

// Portada: título, subtítulo e introducción
agregar(document.querySelector("h1"), -1);
agregar(document.querySelector(".subtitulo"), -1);
agregar(document.querySelector(".introduccion"), -1);

// Cada parte y sus capítulos, en el orden en que aparecen
for (const elemento of document.querySelectorAll(".titulo-parte, .parte-intro, .caja")) {
    if (!elemento.classList.contains("caja")) {
        agregar(elemento, -1);
        continue;
    }
    const numero = capitulos.indexOf(elemento);
    // Dentro de la caja: título, párrafos, elementos de lista y filas de tabla
    for (const parte of elemento.querySelectorAll("h3, p, li, tbody tr, blockquote")) {
        agregar(parte, numero);
    }
}


/* --------------------------------------------------------------------------
   ESTADO DEL REPRODUCTOR
   posicion  número de la frase que toca leer
   sonando   true mientras se está leyendo
   turno     cambia cada vez que se interrumpe, para ignorar lecturas viejas
   -------------------------------------------------------------------------- */
let posicion = 0;
let sonando = false;
let turno = 0;


/* --------------------------------------------------------------------------
   ELEGIR VOZ DE MUJER U HOMBRE
   El navegador no dice si una voz es de mujer o de hombre, así que lo
   adivinamos por el nombre (por ejemplo "Microsoft Raul" o "Jorge").
   Si no hay ninguna voz de hombre en español, usamos la misma voz con un
   tono (pitch) más grave.
   -------------------------------------------------------------------------- */
const nombresDeHombre = ["raul", "jorge", "pablo", "alvaro", "diego", "juan", "carlos", "enrique",
    "gonzalo", "andres", "alonso", "gerardo", "emilio", "manuel", "federico", "tomas", "jose",
    "eduardo", "rodrigo", "lorenzo", "alberto", "mario", "antonio", "male"];

function esDeHombre(vozDelSistema) {
    // toLowerCase pasa a minúsculas; normalize + replace quitan los acentos (Raúl → raul)
    const nombre = vozDelSistema.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return nombresDeHombre.some(n => nombre.includes(n));
}

function buscarVoz() {
    // Solo voces en español; las de México (es-MX) van primero
    const espanol = voz.getVoices().filter(v => v.lang.startsWith("es"));
    espanol.sort((a, b) => (b.lang === "es-MX") - (a.lang === "es-MX"));
    const quiereHombre = tipoVoz.value === "hombre";
    const encontrada = espanol.find(v => esDeHombre(v) === quiereHombre);
    return { voz: encontrada || espanol[0], exacta: Boolean(encontrada) };
}


/* --------------------------------------------------------------------------
   RESALTAR Y MOSTRAR EL AVANCE
   -------------------------------------------------------------------------- */
function marcar() {
    document.querySelectorAll(".leyendo, .caja-activa").forEach(e => e.classList.remove("leyendo", "caja-activa"));
    const frase = frases[posicion];
    if (!frase) {
        return;
    }
    frase.elemento.classList.add("leyendo");
    if (frase.capitulo >= 0) {
        capitulos[frase.capitulo].classList.add("caja-activa");
        estadoTitulo.textContent = "Capítulo " + (frase.capitulo + 1) + " de " + capitulos.length;
        estadoTexto.textContent = capitulos[frase.capitulo].querySelector("h3").textContent;
    } else {
        estadoTitulo.textContent = "Portada";
        estadoTexto.textContent = "En busca de El Dorado";
    }
    barra.style.width = (posicion / (frases.length - 1) * 100) + "%";

    // Si el texto quedó fuera de la pantalla, la página baja hasta él
    const caja = frase.elemento.getBoundingClientRect();
    if (caja.top < 120 || caja.bottom > window.innerHeight - 20) {
        frase.elemento.scrollIntoView({ block: "center" });
    }
}

function actualizarBoton() {
    if (sonando) {
        textoReproducir.textContent = "Pausa";
    } else if (posicion > 0 && posicion < frases.length) {
        textoReproducir.textContent = "Reanudar";
    } else {
        textoReproducir.textContent = "Reproducir";
    }
}


/* --------------------------------------------------------------------------
   LEER
   leerFrase() lee la frase actual y, al terminar, pasa a la siguiente.
   -------------------------------------------------------------------------- */
function leerFrase(miTurno) {
    if (miTurno !== turno || !sonando) {
        return;                                   // es una lectura vieja: no hace nada
    }
    if (posicion >= frases.length) {
        terminar();
        return;
    }
    marcar();
    const lectura = new SpeechSynthesisUtterance(frases[posicion].texto);
    lectura.lang = "es-MX";
    lectura.rate = Number(velocidad.value);
    const elegida = buscarVoz();
    if (elegida.voz) {
        lectura.voice = elegida.voz;
    }
    // Sin la voz pedida: tono más grave para hombre, un poco más agudo para mujer
    if (!elegida.exacta) {
        lectura.pitch = tipoVoz.value === "hombre" ? 0.6 : 1.2;
    }
    lectura.onend = () => {
        if (miTurno === turno) {
            posicion = posicion + 1;
            leerFrase(miTurno);
        }
    };
    voz.speak(lectura);
}

function empezar() {
    turno = turno + 1;
    voz.cancel();
    sonando = true;
    actualizarBoton();
    const miTurno = turno;
    setTimeout(() => leerFrase(miTurno), 80);   // pausa breve para que el navegador suelte la lectura anterior
}

function pausar() {
    turno = turno + 1;
    sonando = false;
    voz.cancel();
    actualizarBoton();
    estadoTexto.textContent = "En pausa";
}

function terminar() {
    sonando = false;
    actualizarBoton();
    estadoTitulo.textContent = "Fin de la lectura";
    estadoTexto.textContent = "Toca reiniciar para escuchar de nuevo.";
    document.querySelectorAll(".leyendo, .caja-activa").forEach(e => e.classList.remove("leyendo", "caja-activa"));
}

function irA(numero) {
    // Math.max y Math.min evitan salirse del principio o del final
    posicion = Math.max(0, Math.min(frases.length - 1, numero));
    empezar();
}

function inicioDeCapitulo(numero) {
    return frases.findIndex(f => f.capitulo === numero);
}

function capituloActual() {
    return frases[Math.min(posicion, frases.length - 1)].capitulo;
}


/* --------------------------------------------------------------------------
   BOTONES
   -------------------------------------------------------------------------- */
if (!voz) {
    estadoTexto.textContent = "Tu navegador no permite la lectura en voz alta. Prueba con Chrome o Edge.";
} else {
    botonReproducir.addEventListener("click", () => {
        if (sonando) {
            pausar();
        } else {
            if (posicion >= frases.length) {
                posicion = 0;
            }
            empezar();
        }
    });

    document.getElementById("atrasar").addEventListener("click", () => irA(posicion - 1));
    document.getElementById("adelantar").addEventListener("click", () => irA(posicion + 1));
    document.getElementById("reiniciar").addEventListener("click", () => irA(0));

    document.getElementById("capSiguiente").addEventListener("click", () => {
        const actual = capituloActual();
        if (actual < capitulos.length - 1) {
            irA(inicioDeCapitulo(actual + 1));
        }
    });

    document.getElementById("capAnterior").addEventListener("click", () => {
        const actual = capituloActual();
        const inicio = actual < 0 ? 0 : inicioDeCapitulo(actual);
        // Si ya va empezado el capítulo, regresa a su inicio; si no, al anterior
        if (posicion > inicio + 1 || actual <= 0) {
            irA(inicio);
        } else {
            irA(inicioDeCapitulo(actual - 1));
        }
    });

    // Al cambiar de voz mientras suena, repite la frase con la nueva voz
    tipoVoz.addEventListener("change", () => {
        const elegida = buscarVoz();
        if (elegida.voz) {
            estadoTexto.textContent = "Voz: " + elegida.voz.name;
        }
        if (sonando) {
            empezar();
        }
    });

    // Al cambiar la velocidad mientras suena, vuelve a leer la frase con la nueva velocidad
    velocidad.addEventListener("change", () => {
        if (sonando) {
            empezar();
        }
    });
}
