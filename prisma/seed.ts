import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

async function main() {
  const defaultKey = process.env.DEFAULT_API_KEY || "neo_live_default_key_2026";
  const keyHash = hashApiKey(defaultKey);

  // 1. Ensure default API Key exists for Scalar / External Webservice
  await prisma.apiKey.upsert({
    where: { keyHash },
    update: { isActive: true, clientName: "ERP_Neostarindo" },
    create: {
      clientName: "ERP_Neostarindo",
      keyHash,
      isActive: true,
    },
  });

  // 2. Keep database clean (empty) so user starts from Step 1 (Upload Template Excel)
  await prisma.decisionPeriod.deleteMany();

  console.log(
    "Database sistem-spk siap (kosong total: 0 periode, 0 kriteria, 0 vendor; 1 default ApiKey aktif)."
  );
}

main()
  .catch((err) => {
    console.error("Seed gagal:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
