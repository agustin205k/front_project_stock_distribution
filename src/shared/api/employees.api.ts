import { request } from "./request";

export type Employee = {
  id: string;
  name: string;
  username: string;
  active: boolean;
};

export function getEmployees(): Promise<Employee[]> {
  return request("/users/employees");
}

export function createEmployee(input: {
  name: string;
  username: string;
  password: string;
}): Promise<Employee> {
  return request("/users/employees", "POST", input);
}

export function updateEmployee(
  id: string,
  changes: { password?: string; active?: boolean },
): Promise<Employee> {
  return request(`/users/employees/${id}`, "PATCH", changes);
}
