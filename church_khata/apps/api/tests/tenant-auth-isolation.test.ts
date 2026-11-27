import { describe, expect, test } from "bun:test";
import { auth } from "../src/auth/auth";
import { bootstrap } from "../src/main";
import { getDb, schema } from "@church-khata/db";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";

describe("Tenant Authentication Isolation Suite", () => {
  test("user from pokhara church cannot sign in with lalitpur tenant context", async () => {
    let errorThrown: any = null;
    let res: any = null;
    try {
      res = await (auth.api as any).signInEmail({
        body: {
          email: "pastor@pokhara.org.np",
          password: "Sachin@2026!",
        },
        headers: new Headers({
          "x-tenant-slug": "lalitpur",
        }),
      });
    } catch (err: any) {
      errorThrown = err;
    }

    expect(errorThrown !== null || res?.error !== undefined).toBe(true);
    const message = errorThrown?.message || res?.error?.message || "";
    expect(message).toContain("does not belong to the church organization");
  });

  test("user from ktm branch cannot sign in with lalitpur tenant context", async () => {
    let errorThrown: any = null;
    let res: any = null;
    try {
      res = await (auth.api as any).signInEmail({
        body: {
          email: "pastor@ktm.org.np",
          password: "Sachin@2026!",
        },
        headers: new Headers({
          "x-tenant-slug": "lalitpur",
        }),
      });
    } catch (err: any) {
      errorThrown = err;
    }

    expect(errorThrown !== null || res?.error !== undefined).toBe(true);
  });

  test("user from independent sachin church cannot sign in to grace network or head domain", async () => {
    for (const target of ["ktm", "grace", "head"]) {
      let errorThrown: any = null;
      let res: any = null;
      try {
        res = await (auth.api as any).signInEmail({
          body: {
            email: "pastor@sachin.org.np",
            password: "Sachin@2026!",
          },
          headers: new Headers({
            "x-tenant-slug": target,
          }),
        });
      } catch (err: any) {
        errorThrown = err;
      }

      expect(errorThrown !== null || res?.error !== undefined).toBe(true);
    }
  });

  test("user from grace network cannot sign in to independent sachin church", async () => {
    let errorThrown: any = null;
    let res: any = null;
    try {
      res = await (auth.api as any).signInEmail({
        body: {
          email: "ktm.pastor@grace.org.np",
          password: "Sachin@2026!",
        },
        headers: new Headers({
          "x-tenant-slug": "sachin",
        }),
      });
    } catch (err: any) {
      errorThrown = err;
    }

    expect(errorThrown !== null || res?.error !== undefined).toBe(true);
  });

  test("branch pastor cannot sign in to central head church leadership portal", async () => {
    let errorThrown: any = null;
    let res: any = null;
    try {
      res = await (auth.api as any).signInEmail({
        body: {
          email: "pastor@pokhara.org.np",
          password: "Sachin@2026!",
        },
        headers: new Headers({
          "x-tenant-slug": "head",
        }),
      });
    } catch (err: any) {
      errorThrown = err;
    }

    expect(errorThrown !== null || res?.error !== undefined).toBe(true);
  });

  test("non-existent church slug rejects login instead of bypassing tenant check", async () => {
    let errorThrown: any = null;
    let res: any = null;
    try {
      res = await (auth.api as any).signInEmail({
        body: {
          email: "pastor@pokhara.org.np",
          password: "Sachin@2026!",
        },
        headers: new Headers({
          "x-tenant-slug": "non-existent-church-xyz",
        }),
      });
    } catch (err: any) {
      errorThrown = err;
    }

    expect(errorThrown !== null || res?.error !== undefined).toBe(true);
  });

  test("user from pokhara church successfully signs in to pokhara tenant", async () => {
    const res = await (auth.api as any).signInEmail({
      body: {
        email: "pastor@pokhara.org.np",
        password: "Sachin@2026!",
      },
      headers: new Headers({
        "x-tenant-slug": "pokhara",
      }),
    });

    expect(res).toBeDefined();
    expect(res?.user?.email).toBe("pastor@pokhara.org.np");
    expect(res?.token).toBeDefined();
  });

  test("head church treasurer and pastor authenticate against head alias", async () => {
    const res = await (auth.api as any).signInEmail({
      body: {
        email: "treasurer@grace.org.np",
        password: "Sachin@2026!",
      },
      headers: new Headers({
        "x-tenant-slug": "head",
      }),
    });

    expect(res).toBeDefined();
    expect(res?.user?.email).toBe("treasurer@grace.org.np");
    expect(res?.token).toBeDefined();
  });

  test("central head church pastor can authenticate across affiliated branches with network oversight", async () => {
    const res = await (auth.api as any).signInEmail({
      body: {
        email: "head@grace.org.np",
        password: "Sachin@2026!",
      },
      headers: new Headers({
        "x-tenant-slug": "ktm",
      }),
    });

    expect(res).toBeDefined();
    expect(res?.user?.email).toBe("head@grace.org.np");
    expect(res?.token).toBeDefined();
  });

  test("dynamic onboarded churches using Gmail emails are strictly isolated from one another", async () => {
    const db = getDb();
    const suffix = Date.now();
    const orgAId = crypto.randomUUID();
    const orgBId = crypto.randomUUID();
    const userAId = crypto.randomUUID();
    const userBId = crypto.randomUUID();
    const slugA = `bethel-${suffix}`;
    const slugB = `zion-${suffix}`;
    const emailA = `ram.bethel.${suffix}@gmail.com`;
    const emailB = `hari.zion.${suffix}@gmail.com`;
    const hashedPassword = await hashPassword("TestPass@2026!");

    await db.insert(schema.organization).values([
      { id: orgAId, slug: slugA, name: "Bethel Fellowship" },
      { id: orgBId, slug: slugB, name: "Zion Church" },
    ]);

    await db.insert(schema.user).values([
      {
        id: userAId,
        email: emailA,
        name: "Pastor Ram",
        emailVerified: true,
        organizationId: orgAId,
        role: "PASTOR",
      },
      {
        id: userBId,
        email: emailB,
        name: "Pastor Hari",
        emailVerified: true,
        organizationId: orgBId,
        role: "PASTOR",
      },
    ]);

    await db.insert(schema.account).values([
      {
        id: crypto.randomUUID(),
        userId: userAId,
        providerId: "credential",
        accountId: userAId,
        password: hashedPassword,
      },
      {
        id: crypto.randomUUID(),
        userId: userBId,
        providerId: "credential",
        accountId: userBId,
        password: hashedPassword,
      },
    ]);

    await db.insert(schema.churchMember).values([
      { id: crypto.randomUUID(), organizationId: orgAId, userId: userAId, role: "owner" },
      { id: crypto.randomUUID(), organizationId: orgBId, userId: userBId, role: "owner" },
    ]);

    try {
      // 1. User A CAN sign into Org A
      const okRes = await (auth.api as any).signInEmail({
        body: { email: emailA, password: "TestPass@2026!" },
        headers: new Headers({ "x-tenant-slug": slugA }),
      });
      expect(okRes?.user?.email).toBe(emailA);
      expect(okRes?.token).toBeDefined();

      // 2. User A CANNOT sign into Org B or sachin
      for (const wrongTarget of [slugB, "sachin", "head"]) {
        let rejected = false;
        try {
          const badRes = await (auth.api as any).signInEmail({
            body: { email: emailA, password: "TestPass@2026!" },
            headers: new Headers({ "x-tenant-slug": wrongTarget }),
          });
          if (badRes?.error) rejected = true;
        } catch {
          rejected = true;
        }
        expect(rejected).toBe(true);
      }
    } finally {
      await db.delete(schema.user).where(eq(schema.user.id, userAId));
      await db.delete(schema.user).where(eq(schema.user.id, userBId));
      await db.delete(schema.organization).where(eq(schema.organization.id, orgAId));
      await db.delete(schema.organization).where(eq(schema.organization.id, orgBId));
    }
  });

  test("live HTTP server blocks cross-tenant sign-in and rejects cross-tenant session cookies", async () => {
    const app = await bootstrap();
    await app.listen(0);
    const server = app.getHttpServer();
    const address = server.address();
    const port = typeof address === "string" ? address : address.port;
    const baseUrl = `http://localhost:${port}`;

    try {
      // 1. Cross-tenant sign-in via Origin/Referer/Host returns 401
      const crossLoginRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-host": "lalitpur.localhost:3002",
        },
        body: JSON.stringify({
          email: "pastor@pokhara.org.np",
          password: "Sachin@2026!",
        }),
      });
      expect(crossLoginRes.status).toBe(401);

      // 2. Legitimate sign-in to pokhara yields a valid session cookie
      const validLoginRes = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-tenant-slug": "pokhara",
        },
        body: JSON.stringify({
          email: "pastor@pokhara.org.np",
          password: "Sachin@2026!",
        }),
      });
      expect(validLoginRes.status).toBe(200);
      const setCookie = validLoginRes.headers.get("set-cookie") || "";
      const tokenCookie = setCookie
        .split(",")
        .map((c) => c.trim().split(";")[0])
        .find((kv) => kv.startsWith("better-auth.session_token="));
      expect(tokenCookie).toBeDefined();

      // 3. Reusing pokhara's session cookie on pokhara returns the active session
      const pokharaSessionRes = await fetch(`${baseUrl}/api/auth/get-session`, {
        headers: {
          cookie: tokenCookie!,
          "x-forwarded-host": "pokhara.localhost:3002",
        },
      });
      expect(pokharaSessionRes.status).toBe(200);
      const pokharaSessionJson = (await pokharaSessionRes.json()) as any;
      expect(pokharaSessionJson?.user?.email).toBe("pastor@pokhara.org.np");

      // 4. Reusing pokhara's session cookie on lalitpur returns null (session stripped)
      const lalitpurSessionRes = await fetch(`${baseUrl}/api/auth/get-session`, {
        headers: {
          cookie: tokenCookie!,
          "x-forwarded-host": "lalitpur.localhost:3002",
        },
      });
      expect(lalitpurSessionRes.status).toBe(200);
      const lalitpurSessionJson = (await lalitpurSessionRes.json()) as any;
      expect(lalitpurSessionJson).toBeNull();

      // 5. Reusing pokhara's session cookie against lalitpur API route is rejected with 403 Forbidden
      const lalitpurApiRes = await fetch(`${baseUrl}/api/v1/finance/funds`, {
        headers: {
          cookie: tokenCookie!,
          "x-tenant-slug": "lalitpur",
          "x-tenant-id": "lalitpur",
        },
      });
      expect(lalitpurApiRes.status).toBe(403);
    } finally {
      await app.close();
    }
  });
});
