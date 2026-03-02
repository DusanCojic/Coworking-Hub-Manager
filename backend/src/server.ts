import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import userRoutes from './routes/user.routes';
import spaceRoutes from './routes/space.routes';
import reservationRoutes from './routes/reservation.routes';
import adminRoutes from './routes/admin.routes';
import statsRoutes from './routes/stats.routes';
import reportsRoutes from './routes/reports.routes';

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

// serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

mongoose.connect('mongodb://127.0.0.1:27017/CoworkingHubManager')
    .then(() => console.log('Uspešno povezan sa MongoDB bazom.'))
    .catch(err => console.error('Greška pri povezivanju sa bazom:', err));

app.use('/api/users', userRoutes);
app.use('/api/spaces', spaceRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/reports', reportsRoutes);

app.get('/', (req, res) => {
    res.send('Server je pokrenut!');
});

app.listen(PORT, () => {
    console.log(`Server radi na adresi: http://localhost:${PORT}`);
});