const socket = io();
let miNombre = "";
let miAvatar = "";
let esMaster = false;
let tiempoRestante = 30;
let timerInterval;

// Generar avatar aleatorio al cargar
window.onload = () => {
    miAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${Math.random()}`;
    document.getElementById('avatar-preview').innerHTML = `<img src="${miAvatar}" width="100">`;
};

function unirse() {
    miNombre = document.getElementById('input-nombre').value;
    if (!miNombre) return alert("Pon un nombre");
    socket.emit('unirse', { nombre: miNombre, avatar: miAvatar });
    document.getElementById('pantalla-login').hidden = true;
    document.getElementById('pantalla-lobby').hidden = false;
}

function iniciarJuego() {
    socket.emit('iniciar_juego');
}

function siguienteRonda() {
    socket.emit('siguiente_ronda');
}

socket.on('configuracion_inicial', (data) => {
    esMaster = data.esMaster;
    if (esMaster) document.getElementById('btn-iniciar').hidden = false;
});

socket.on('actualizar_lista_jugadores', (jugadores) => {
    const lista = document.getElementById('lista-jugadores');
    lista.innerHTML = jugadores.map(j => `<div><img src="${j.avatar}" width="30"> ${j.nombre}</div>`).join('');
});

socket.on('nueva_ronda', (data) => {
    document.getElementById('pantalla-lobby').hidden = true;
    document.getElementById('pantalla-ranking').hidden = true;
    document.getElementById('pantalla-juego').hidden = false;
    
    document.getElementById('foto-pregunta').src = `/fotos/${data.foto}`;
    const contenedorOpciones = document.getElementById('opciones');
    contenedorOpciones.innerHTML = '';
    
    data.opciones.forEach(op => {
        const btn = document.createElement('button');
        btn.innerText = op;
        btn.onclick = () => enviarRespuesta(op, btn);
        contenedorOpciones.appendChild(btn);
    });

    iniciarTimer();
});

function iniciarTimer() {
    tiempoRestante = 30;
    document.getElementById('timer').innerText = tiempoRestante;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        tiempoRestante--;
        document.getElementById('timer').innerText = tiempoRestante;
        if (tiempoRestante <= 0) {
            clearInterval(timerInterval);
            // Si no respondió, enviar vacío
            enviarRespuesta(null);
        }
    }, 1000);
}

function enviarRespuesta(opcion, btn) {
    clearInterval(timerInterval);
    socket.emit('enviar_respuesta', { respuesta: opcion, tiempo: tiempoRestante });
    const botones = document.querySelectorAll('#opciones button');
    botones.forEach(b => {
        b.disabled = true;
        if (b === btn) b.style.backgroundColor = '#ffa500';
    });
}

socket.on('mostrar_resultados', (data) => {
    const botones = document.querySelectorAll('#opciones button');
    botones.forEach(b => {
        if (b.innerText === data.correcta) b.style.backgroundColor = '#4CAF50';
        else if (b.style.backgroundColor === 'rgb(255, 165, 0)') b.style.backgroundColor = '#f44336';
    });
    if (esMaster) document.getElementById('btn-siguiente').hidden = false;
    setTimeout(() => {
        if (esMaster) {
            // Se puede automatizar o esperar al click del master
        }
    }, 3000);
});

socket.on('mostrar_ranking', (ranking) => {
    mostrarPantallaRanking(ranking, "Ranking Parcial");
});

socket.on('fin_juego', (ranking) => {
    mostrarPantallaRanking(ranking, `🎉 ¡GANADOR: ${ranking[0].nombre}! 🎉`);
});

function mostrarPantallaRanking(ranking, titulo) {
    document.getElementById('pantalla-juego').hidden = true;
    document.getElementById('pantalla-ranking').hidden = false;
    document.getElementById('titulo-ranking').innerText = titulo;
    
    const lista = document.getElementById('ranking-lista');
    const maxPuntos = ranking[0].puntos || 1;
    
    lista.innerHTML = ranking.map(j => `
        <div class="fila-ranking">
            <span>${j.nombre}</span>
            <div class="barra-bg"><div class="barra-fg" style="width: ${(j.puntos / maxPuntos) * 100}%"></div></div>
            <span>${j.puntos}</span>
        </div>
    `).join('');
}