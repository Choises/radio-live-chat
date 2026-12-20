const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

// 🟢 Απαντάει στον browser και στο UptimeRobot ότι ο server είναι ενεργός
app.get('/', (req, res) => {
    res.send('Chat Server is Alive!');
});

const server = http.createServer(app);
const io = new Server(server, {
    maxHttpBufferSize: 1e7, // 📸 Επιτρέπει μεγάλα GIFs & εικόνες έως 10MB
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

let onlineUsers = 0;

io.on('connection', (socket) => {
    onlineUsers++;
    io.emit('user-count', onlineUsers);
    console.log(`Ένας χρήστης συνδέθηκε. Online: ${onlineUsers}`);

    // 🏷️ Ιδιωτικό κανάλι χρήστη για στεγανά πριβέ μηνύματα
    socket.on('register-user', (userId) => {
        if (userId) {
            socket.join(userId);
        }
    });

    socket.on('send-message', (data) => {
        // 🔒 Αν είναι πριβέ μήνυμα (και όχι εντολή BAN)
        if (data.targetUserId && data.type !== 'ban-user') {
            io.to(data.targetUserId).emit('receive-message', data);
            if (data.userId && data.userId !== data.targetUserId) {
                io.to(data.userId).emit('receive-message', data);
            }
            return;
        }

        // 📢 Δημόσιο μήνυμα ή εντολή διαχείρισης
        io.emit('receive-message', data);
    });

    socket.on('disconnect', () => {
        onlineUsers--;
        if (onlineUsers < 0) onlineUsers = 0;
        io.emit('user-count', onlineUsers);
        console.log(`Ένας χρήστης αποσυνδέθηκε. Online: ${onlineUsers}`);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
