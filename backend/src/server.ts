import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import userRoutes from './routes/user.routes';

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

mongoose.connect('mongodb://127.0.0.1:27017/CoworkingHubManager')
    .then(() => console.log('Uspešno povezan sa MongoDB bazom.'))
    .catch(err => console.error('Greška pri povezivanju sa bazom:', err));

app.use('/api/users', userRoutes);

app.get('/', (req, res) => {
    res.send('Server je pokrenut!');
});

app.listen(PORT, () => {
    console.log(`Server radi na adresi: http://localhost:${PORT}`);
});