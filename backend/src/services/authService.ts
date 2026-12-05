import pool from "../config/db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

export const registerUser = async (
  name: string,
  email: string,
  password: string,
  role: "student" | "recruiter",
  companyName?: string
) => {
  const normalizedEmail = email.trim().toLowerCase();
  const [existing]: any = await pool.query("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
  if (existing.length > 0) throw AppError.conflict("Email already exists", "EMAIL_EXISTS");

  const hashed = await bcrypt.hash(password, 12);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result]: any = await conn.query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [name, normalizedEmail, hashed, role]
    );
    if (role === "recruiter") {
      await conn.query("INSERT INTO recruiters (user_id, company_name) VALUES (?, ?)", [
        result.insertId,
        companyName?.trim() || "Not specified",
      ]);
    }
    await conn.commit();
  } catch (e: any) {
    await conn.rollback();
    if (e?.code === "ER_DUP_ENTRY") throw AppError.conflict("Email already exists", "EMAIL_EXISTS");
    throw e;
  } finally {
    conn.release();
  }

  return { message: "User registered successfully" };
};

export const loginUser = async (email: string, password: string) => {
  const [users]: any = await pool.query("SELECT * FROM users WHERE email = ?", [email.trim().toLowerCase()]);
  const user = users[0];

  // Same error for unknown email and wrong password (no account enumeration).
  const ok = user ? await bcrypt.compare(password, user.password) : false;
  if (!user || !ok) throw AppError.unauthorized("Invalid credentials");

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });

  return {
    message: "Login successful",
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};
