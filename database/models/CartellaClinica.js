const mongoose = require('mongoose');

const cartellaClinicaSchema = new mongoose.Schema({
    threadId: {
        type: String,
        required: true,
        unique: true
    },
    titolo: {
        type: String,
        required: true
    },
    descrizione: {
        type: String,
        required: true
    }
});

module.exports = mongoose.model('CartellaClinica', cartellaClinicaSchema);