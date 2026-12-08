import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";
import { blogRepository } from "../repository/blog.repository";
import { Blog, CreateBlogDto, UpdateBlogDto } from "../domain/blog.entity";

const CACHE_PREFIX = "yrt:v1:blogs:";

export class BlogService {
  async getAllBlogs(options?: { featuredOnly?: boolean; tag?: string }): Promise<Blog[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}all:${JSON.stringify(options || {})}`, 300, () =>
      blogRepository.findAll(options)
    );
  }

  async getFeaturedBlogs(): Promise<Blog[]> {
    return cacheGetOrSet(`${CACHE_PREFIX}featured`, 300, () =>
      blogRepository.findAll({ featuredOnly: true })
    );
  }

  async getBlogBySlug(slug: string): Promise<Blog | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}slug:${slug}`, 600, () =>
      blogRepository.findBySlug(slug)
    );
  }

  async getBlogById(id: string): Promise<Blog | null> {
    return cacheGetOrSet(`${CACHE_PREFIX}id:${id}`, 600, () =>
      blogRepository.findById(id)
    );
  }

  async createBlog(data: CreateBlogDto): Promise<Blog> {
    const slug = data.slug
      ? data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-")
      : data.title.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-");

    const created = await blogRepository.create({ ...data, slug });
    await cacheDelPrefix(CACHE_PREFIX);
    return created;
  }

  async updateBlog(data: UpdateBlogDto): Promise<Blog> {
    const updated = await blogRepository.update(data);
    await cacheDelPrefix(CACHE_PREFIX);
    return updated;
  }

  async deleteBlog(id: string): Promise<boolean> {
    const deleted = await blogRepository.delete(id);
    if (deleted) await cacheDelPrefix(CACHE_PREFIX);
    return deleted;
  }
}

export const blogService = new BlogService();
