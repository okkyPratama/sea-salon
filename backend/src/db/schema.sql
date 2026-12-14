CREATE TABLE review(
	id SERIAL PRIMARY KEY,
	customer_name VARCHAR(100) NOT NULL,
	rating INTEGER NOT NULL,
	comment VARCHAR(255) NOT NULL
);

INSERT INTO review (customer_name,rating,comment)
VALUES
	('Cassandra',5,'Salonnnya bagus'), 
	('Joanna',3,'b aja inimah'),
	('Michelle',1,'Hasilnya kurang memuaskan');

CREATE TABLE users(
	user_id serial primary key,
	fullname varchar(100) not null,
	email varchar(100) not null,
	phone_number varchar(100) not null,
	password  varchar(255) not null,
	role varchar(25) not null
);

-- Emails are unique case-insensitively (the API stores them lowercase)
CREATE UNIQUE INDEX users_email_unique ON users (LOWER(email));

CREATE EXTENSION IF NOT EXISTS pgcrypto;
insert into users(fullname,email,phone_number,password,role)
values ('Thomas N','thomas.n@compfest.id','08123456789',crypt('Admin123',gen_salt('bf',10)),'Admin');

CREATE TABLE services(
	id serial primary key,
	name varchar(50) not null,
	duration_per_session time not null
);
-- A service name may exist only once (case-insensitive)
CREATE UNIQUE INDEX services_name_unique ON services (LOWER(name));
insert into services(name,duration_per_session)
values('Haircuts and styling','01:00:00'),
	('Manicure and pedicure','01:00:00'),  
	('Facial treatment','01:00:00');

CREATE TABLE branch(
	id serial primary key,
	branch_name varchar(100) not null,
	branch_location varchar(100) not null,
	opening_time time not null,
	closing_time time not null
);
insert into branch(branch_name,branch_location,opening_time,closing_time)
values ('SEA Salon Pusat','Jl. Sudirman No. 1, Jakarta','09:00:00','21:00:00'),
	('SEA Salon Bandung','Jl. Braga No. 10, Bandung','10:00:00','20:00:00');

CREATE TABLE reservations(
	id SERIAL PRIMARY KEY,
	user_id integer not null,
	name VARCHAR(100) NOT NULL,
	phone_number VARCHAR(20) NOT NULL,
	service VARCHAR(50) NOT NULL,
	-- Salon local wall-clock time (no time zone)
	date_time TIMESTAMP NOT NULL,
	branch_id INTEGER REFERENCES branch(id),
	constraint user_id foreign key(user_id) references users(user_id)
);

CREATE TABLE branch_services (
	id serial primary key,
	branch_id INTEGER REFERENCES branch(id),
	service_id INTEGER REFERENCES services(id),
	duration_per_session TIME NOT NULL,
	UNIQUE (branch_id, service_id)
);

-- Every service is offered at SEA Salon Pusat; SEA Salon Bandung has no facial treatment
insert into branch_services(branch_id,service_id,duration_per_session)
select b.id, s.id, s.duration_per_session
from branch b cross join services s
where b.branch_name = 'SEA Salon Pusat'
	or (b.branch_name = 'SEA Salon Bandung' and s.name <> 'Facial treatment');
