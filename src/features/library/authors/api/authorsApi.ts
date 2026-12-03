import httpCommon from '@/config/http-common';
import type { Author } from '@/features/library/authors/types';

export async function fetchAuthors(): Promise<Author[]> {
  const response = await httpCommon.get(`/v1/library/author`);
  // Pusta lista = 204 bez treści.
  return Array.isArray(response.data) ? response.data : [];
}

export async function createAuthor(author: Author): Promise<Author> {
  const response = await httpCommon.post(`/v1/library/author`, author);
  return response.data;
}

export async function updateAuthor(author: Author): Promise<Author> {
  const response = await httpCommon.put(`/v1/library/author`, author);
  return response.data;
}

export async function deleteAuthor(authorId: number): Promise<void> {
  await httpCommon.delete(`/v1/library/author/${authorId}`);
}
