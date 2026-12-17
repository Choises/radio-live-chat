const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    maxHttpBufferSize: 5e6,
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 📋 Λίστα συνδεδεμένων χρηστών (socket.id -> { userId, name, avatar, color, isAdmin })
const connectedUsers = new Map();

function broadcastUserList() {
    const usersArray = Array.from(connectedUsers.values());
    io.emit('user-list', usersArray);
    io.emit('user-count', usersArray.length);
}

io.on('connection', (socket) => {
    console.log(`Νέα σύνδεση: ${socket.id}`);

    // 🏷️ Εγγραφή ή ενημέρωση στοιχείων χρήστη (Όνομα, Avatar, Χρώμα)
    socket.on('register-user', (userData) => {
        if (!userData || !userData.userId) return;
        socket.join(userData.userId);
        connectedUsers.set(socket.id, {
            userId: userData.userId,
            name: userData.name || 'Επισκέπτης',
            avatar: userData.avatar || '🎧',
            color: userData.color || '#00ffcc',
            isAdmin: !!userData.isAdmin
        });
        broadcastUserList();
    });

    socket.on('send-message', (data) => {
        // 🔒 Πριβέ μήνυμα (μόνο σε παραλήπτη & αποστολέα)
        if (data.targetUserId && data.type !== 'ban-user') {
            io.to(data.targetUserId).emit('receive-message', data);
            if (data.userId && data.userId !== data.targetUserId) {
                io.to(data.userId).emit('receive-message', data);
            }
            return;
        }

        // 📢 Δημόσιο μήνυμα ή εντολές διαχείρισης
        io.emit('receive-message', data);
    });

    socket.on('disconnect', () => {
        connectedUsers.delete(socket.id);
        broadcastUserList();
        console.log(`Αποσύνδεση: ${socket.id}`);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
