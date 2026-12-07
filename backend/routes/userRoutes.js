const express = require("express");
const router = express.Router();

const {pridobiUporabnika} = require("../controllers/userController");

router.get("/:id", pridobiUporabnika);

module.exports = router;
