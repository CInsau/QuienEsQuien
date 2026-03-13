const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let jugadores = {};
let fotos = [];
let rondaActual = 0;
let estadoJuego = 'LOBBY'; // LOBBY, PREGUNTA, RESULTADOS, RANKING, FINAL
let respuestasRecibidas = 0;

// Leer fotos de la carpeta
function cargarFotos() {
    const dir = path.join(__dirname, 'public/fotos');
    return fs.readdirSync(dir)
        .filter(file => file.endsWith('.jpg') || file.endsWith('.png'))
        .map(file => ({
            archivo: file,
            nombre: file.split('.')[0].replace(/_/g, ' ')
        }))
        .sort(() => Math.random() - 0.5);
}

fotos = cargarFotos();

io.on('connection', (socket) => {
    // Al unirse
    socket.on('unirse', (datos) => {
        jugadores[socket.id] = {
            id: socket.id,
            nombre: datos.nombre,
            avatar: datos.avatar,
            puntos: 0,
            respondido: false,
            esMaster: Object.keys(jugadores).length === 0 // El primero es el Master
        };
        io.emit('actualizar_lista_jugadores', Object.values(jugadores));
        socket.emit('configuracion_inicial', { esMaster: jugadores[socket.id].esMaster });
    });

    socket.on('iniciar_juego', () => {
        if (jugadores[socket.id]?.esMaster) {
            enviarRonda();
        }
    });

    socket.on('enviar_respuesta', (data) => {
        const jugador = jugadores[socket.id];
        if (jugador && !jugador.respondido && estadoJuego === 'PREGUNTA') {
            jugador.respondido = true;
            respuestasRecibidas++;
            
            const correcta = fotos[rondaActual].nombre;
            if (data.respuesta === correcta) {
                // Puntos por tiempo (data.tiempo es segundos restantes)
                jugador.puntos += Math.round(100 * (data.tiempo / 30));
            }

            if (respuestasRecibidas >= Object.keys(jugadores).length) {
                mostrarResultados();
            }
        }
    });

    socket.on('siguiente_ronda', () => {
        if (jugadores[socket.id]?.esMaster) {
            rondaActual++;
            if (rondaActual >= fotos.length) {
                estadoJuego = 'FINAL';
                io.emit('fin_juego', obtenerRanking());
            } else if (rondaActual % 3 === 0 && rondaActual !== 0) {
                estadoJuego = 'RANKING';
                io.emit('mostrar_ranking', obtenerRanking());
            } else {
                enviarRonda();
            }
        }
    });

    socket.on('disconnect', () => {
        delete jugadores[socket.id];
        io.emit('actualizar_lista_jugadores', Object.values(jugadores));
    });
});

function enviarRonda() {
    estadoJuego = 'PREGUNTA';
    respuestasRecibidas = 0;
    Object.values(jugadores).forEach(j => j.respondido = false);

    const correcta = fotos[rondaActual].nombre;
    let opciones = [correcta];
    
    // Coger 3 opciones aleatorias distintas de la correcta
    const resto = fotos.filter(f => f.nombre !== correcta).map(f => f.nombre);
    opciones.push(...resto.sort(() => Math.random() - 0.5).slice(0, 3));
    opciones.sort(() => Math.random() - 0.5);

    io.emit('nueva_ronda', {
        foto: fotos[rondaActual].archivo,
        opciones: opciones,
        numeroRonda: rondaActual + 1
    });
}

function mostrarResultados() {
    estadoJuego = 'RESULTADOS';
    io.emit('mostrar_resultados', { correcta: fotos[rondaActual].nombre });
}

function obtenerRanking() {
    return Object.values(jugadores).sort((a, b) => b.puntos - a.puntos);
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor en puerto ${PORT}`));