import {
  type ConnectListItemDTO,
  connectionKeys,
  repository,
} from '@/entities/connect';
import { useQuery } from '@tanstack/react-query';

const CONNECTION_PAGE_SIZE = 10;
const CONNECTION_SORT = ['acceptedDate,DESC'];

export const loadStudentGuardianConnections = async (): Promise<
  ConnectListItemDTO[]
> => {
  const guardians = new Map<number, ConnectListItemDTO>();
  let requestedPage = 0;

  while (true) {
    const response = await repository.connect.getConnectionList({
      page: requestedPage,
      size: CONNECTION_PAGE_SIZE,
      sort: CONNECTION_SORT,
    });

    if (response.page !== requestedPage) {
      throw new Error('CONNECTION_PAGE_MISMATCH');
    }

    response.connectionList.forEach((connection) => {
      if (
        connection.state === 'APPROVED' &&
        connection.opponent.role === 'ROLE_PARENT'
      ) {
        guardians.set(connection.id, connection);
      }
    });

    if (response.last) return [...guardians.values()];

    const nextPage = requestedPage + 1;
    if (nextPage >= response.totalPages) {
      throw new Error('CONNECTION_PAGINATION_INCOMPLETE');
    }
    requestedPage = nextPage;
  }
};

export const useStudentGuardianConnections = () =>
  useQuery({
    queryKey: [
      ...connectionKeys.lists(),
      'student-guardian-all-pages',
    ] as const,
    queryFn: loadStudentGuardianConnections,
  });
