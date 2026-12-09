import { useQuery } from '@tanstack/react-query';
import { libraryApi } from '../api/quizzes.js';

export function useLibrarySubjects() {
  return useQuery({
    queryKey: ['library', 'subjects'],
    queryFn: () => libraryApi.subjects().then((data) => data.subjects),
    staleTime: 60_000,
  });
}
