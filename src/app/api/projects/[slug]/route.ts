import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const project = await prisma.project.update({
    where: { slug: params.slug },
    data: { viewCount: { increment: 1 } },
    include: {
      developer: {
        select: { username: true, displayName: true, avatarUrl: true, isVerified: true, bio: true }
      },
      ratings: {
        orderBy: { createdAt: "desc" },
        include: { user: { select: { username: true, displayName: true, avatarUrl: true } } }
      }
    }
  }).catch(() => null);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const avg =
    project.ratings.length > 0
      ? project.ratings.reduce((sum, r) => sum + r.stars, 0) / project.ratings.length
      : 0;

  return NextResponse.json({
    project: { ...project, avgRating: Math.round(avg * 10) / 10, ratingCount: project.ratings.length }
  });
}
