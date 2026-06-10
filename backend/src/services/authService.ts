import pool from "../config/db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

export const registerUser = async (
  name: string,
  email: string,
  password: string,
  role: string
) => {

  const [existingUsers]: any = await pool.query(
    "SELECT * FROM users WHERE email = ?",
    [email]
  );

  if (existingUsers.length > 0) {
    throw new Error("Email already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await pool.query(
    `INSERT INTO users(name,email,password,role)
     VALUES(?,?,?,?)`,
    [name, email, hashedPassword, role]
  );

  return {
    message: "User registered successfully",
  };
};



export const loginUser = async (
  email: string,
  password: string
) => {

  const [users]: any = await pool.query(
    "SELECT * FROM users WHERE email = ?",
    [email]
  );

  if (users.length === 0) {
    throw new Error("Invalid credentials");
  }

  const user = users[0];

  const isMatch = await bcrypt.compare(
    password,
    user.password
  );

  if (!isMatch) {
    throw new Error("Invalid credentials");
  }

  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role
    },
    process.env.JWT_SECRET as string,
    {
      expiresIn: "7d"
    }
  );

  return {
    message: "Login successful",
    token
  };
};