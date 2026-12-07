const mongoose = require("mongoose");
const User = require("../models/User");
const Team = require("../models/Team");

async function pridobiUporabnika(req, res) {
    try {
        const {id} = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                sporocilo: "Neveljaven ID uporabnika.",
            });
        }

        const uporabnik = await User.findById(id).select("username teamId");

        if (!uporabnik) {
            return res.status(404).json({
                sporocilo: "Uporabnik ne obstaja.",
            });
        }

        let ekipa = null;

        if (uporabnik.teamId) {
            const najdenaEkipa = await Team.findById(uporabnik.teamId).select("name");

            if (najdenaEkipa) {
                ekipa = {_id: najdenaEkipa._id, name: najdenaEkipa.name};
            }
        }

        return res.json({
            uporabnik: {_id: uporabnik._id, username: uporabnik.username},
            ekipa,
        });
    } catch (error) {
        return res.status(500).json({
            sporocilo: "Napaka pri pridobivanju uporabnika.",
        });
    }
}

module.exports = {pridobiUporabnika};
