import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import sharp from "sharp";
import { authenticatedUser, authError } from "@/lib/firebase-admin";
import { BodyTooLargeError, readForm } from "@/lib/request-body";
import { diamondRegistrations, registrations } from "@/lib/mongodb";
import { imageStorage, imageUrls as resolveImageUrls } from "@/lib/supabase";
import {
  badInput,
  duplicateMessage,
  normalizeBranch,
  normalizeGender,
  normalizePhone,
  validationError,
} from "@/lib/registration-helpers";
import { BLOOD_GROUPS, RELATIONS, YEARS_OF_STUDY } from "@/lib/fest";

export const runtime = "nodejs";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  let user;
  try {
    user = await authenticatedUser(request);
  } catch (error) {
    return authError(error);
  }

  let uploaded: string[] = [];
  try {
    if (Number(request.headers.get("content-length")) > 20 * 1024 * 1024) {
      return Response.json({ error: "Upload too large (max 20 MB)." }, { status: 413 });
    }

    const collection = await registrations();
    const existing =
      (await collection.findOne({ firebaseUid: user.uid })) ??
      (await (await diamondRegistrations()).findOne({ firebaseUid: user.uid }));
    if (existing) {
      return Response.json(
        { error: "This account is already registered. Please log in to view your ID Pass." },
        { status: 409 }
      );
    }

    const form = await readForm(request);
    const email = (user.email || String(form.get("email") ?? "")).trim().toLowerCase();
    const firstName = String(form.get("firstName") ?? "").trim();
    const middleName = String(form.get("middleName") ?? "").trim();
    const surname = String(form.get("surname") ?? "").trim();
    const grnumber = String(form.get("grnumber") ?? "").trim();
    const gender = normalizeGender(form.get("gender"));
    const branch = normalizeBranch(form.get("branch"), gender);
    const phone = normalizePhone(form.get("phone"));
    const bloodGroup = String(form.get("bloodGroup") ?? "").trim();
    const dobRaw = String(form.get("dob") ?? "").trim();
    const homeTown = String(form.get("homeTown") ?? "").trim();
    const college = String(form.get("college") ?? "").trim();
    const course = String(form.get("course") ?? "").trim();
    const year = String(form.get("year") ?? "").trim();
    const emergency = normalizePhone(form.get("emergency"));
    const relation = String(form.get("relation") ?? "").trim();

    if (!email) {
      return Response.json({ error: "Verified email is required." }, { status: 400 });
    }
    if (!firstName || !middleName || !surname) {
      return Response.json({ error: "First name, middle name, and surname are required." }, { status: 400 });
    }
    if (!grnumber) {
      return Response.json({ error: "GR number is required." }, { status: 400 });
    }
    if (!BLOOD_GROUPS.includes(bloodGroup as (typeof BLOOD_GROUPS)[number])) {
      return Response.json({ error: "Select a valid blood group." }, { status: 400 });
    }
    const dob = new Date(dobRaw);
    if (!dobRaw || Number.isNaN(dob.getTime()) || dob > new Date()) {
      return Response.json({ error: "Enter a valid date of birth." }, { status: 400 });
    }
    if (!homeTown || !college || !course) {
      return Response.json({ error: "Home town, college, and course are required." }, { status: 400 });
    }
    if (!YEARS_OF_STUDY.includes(year as (typeof YEARS_OF_STUDY)[number])) {
      return Response.json({ error: "Select a valid year of study." }, { status: 400 });
    }
    if (!RELATIONS.includes(relation as (typeof RELATIONS)[number])) {
      return Response.json({ error: "Select a valid emergency contact relation." }, { status: 400 });
    }

    const photo = form.get("photo");
    if (
      !(photo instanceof File) ||
      photo.size === 0 ||
      photo.size > 15 * 1024 * 1024
    ) {
      return Response.json({ error: "Upload 1 portrait photo (JPG, PNG, or WebP, max 15 MB)." }, { status: 400 });
    }
    if (photo.type && !ALLOWED_TYPES[photo.type] && photo.type !== "image/jpg") {
      return Response.json({ error: "Unsupported photo type. Please upload JPG, PNG, or WebP." }, { status: 400 });
    }

    const { storage } = imageStorage();
    const nameSlug = [firstName, middleName, surname]
      .join(" ")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "helium-participant";

    const storagePath = `registrations/${nameSlug}-${randomUUID()}.jpg`;
    let bytes: Buffer;
    try {
      const input = Buffer.from(await photo.arrayBuffer());
      const metadata = await sharp(input, { limitInputPixels: 25000000 }).metadata();
      if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) {
        return Response.json({ error: "Unsupported image format." }, { status: 400 });
      }
      bytes = await sharp(input, { limitInputPixels: 25000000 })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
    } catch {
      return Response.json({ error: "Could not process portrait photo." }, { status: 400 });
    }

    const { error: uploadError } = await storage.upload(storagePath, bytes, {
      contentType: "image/jpeg",
      upsert: false,
    });
    if (uploadError) throw uploadError;
    uploaded.push(storagePath);

    const imageUrls = await resolveImageUrls(uploaded);
    const _id = new ObjectId();
    const passNo = `#${_id.toString()}`;
    const now = new Date();

    const doc = {
      _id,
      firebaseUid: user.uid,
      email,
      firstName,
      middleName,
      surname,
      grnumber,
      gender,
      branch,
      phone,
      bloodGroup,
      dob,
      homeTown,
      college,
      course,
      year,
      emergency,
      relation,
      role: "helium",
      outdoor: [],
      indoor: [],
      outdoorSports: "None",
      indoorSports: "None",
      alsoParticipatesInCultural: false,
      agreement: true,
      passNo,
      imagePaths: uploaded,
      imageUrls,
      formSource: "helium",
      registrationStatus: "completed",
      isVerified: true,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    await collection.insertOne(doc);
    uploaded = [];

    return Response.json({
      success: true,
      passNo,
      participant: {
        name: [firstName, middleName, surname].join(" "),
        grNo: grnumber,
        branch,
        gender,
        bloodGroup,
        dob: dobRaw,
        mobile: phone.replace(/^\+91/, ""),
        email,
        college,
        course,
        year,
        photo: imageUrls[0] ?? null,
      },
    });
  } catch (error) {
    if (uploaded.length) {
      try {
        await imageStorage().storage.remove(uploaded);
      } catch {}
    }
    const dup = duplicateMessage(error);
    if (dup) return Response.json({ error: dup }, { status: 409 });
    if (validationError(error)) return badInput(error);
    if (error instanceof Error) {
      if (error.message === "INVALID_GENDER") {
        return Response.json({ error: "Select Male or Female." }, { status: 400 });
      }
      if (error.message === "INVALID_BRANCH") {
        return Response.json({ error: "Select a valid Hostel Branch." }, { status: 400 });
      }
      if (error.message === "INVALID_PHONE") {
        return Response.json({ error: "Enter a valid 10-digit Indian mobile number." }, { status: 400 });
      }
    }
    if (error instanceof BodyTooLargeError) {
      return Response.json({ error: "Photo upload is too large." }, { status: 413 });
    }
    const detail = error instanceof Error ? error.message : String(error || "Unknown error");
    console.error("Helium registration failed:", error);
    return Response.json(
      { error: `Could not submit Helium form: ${detail}` },
      { status: 500 }
    );
  }
}
