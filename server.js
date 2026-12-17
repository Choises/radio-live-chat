const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    maxHttpBufferSize: 5e6, // 📸 Επιτρέπει εικόνες και GIFs έως 5MB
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

    // 🏷️ Κάθε χρήστης μπαίνει σε ένα δικό του ιδιωτικό "δωμάτιο" με το myUserId του
    socket.on('register-user', (userId) => {
        if (userId) {
            socket.join(userId);
        }
    });

    socket.on('send-message', (data) => {
        // 🔒 ΑΝ ΕΙΝΑΙ ΠΡΙΒΕ ΜΗΝΥΜΑ (και όχι εντολή BAN):
        // Ο server το στέλνει ΑΠΟΚΛΕΙΣΤΙΚΑ στον παραλήπτη και στον αποστολέα!
        if (data.targetUserId && data.type !== 'ban-user') {
            io.to(data.targetUserId).emit('receive-message', data);
            if (data.userId && data.userId !== data.targetUserId) {
                io.to(data.userId).emit('receive-message', data);
            }
            return; // ⛔ Σταματάει εδώ — ΔΕΝ φεύγει ποτέ στους υπόλοιπους θεατές!
        }

        // 📢 Αν είναι δημόσιο μήνυμα (ή εντολή διαγραφής/ban), φεύγει κανονικά σε όλους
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
