DROP DATABASE IF EXISTS bookstore_db;
CREATE DATABASE bookstore_db;
USE bookstore_db;

DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS user;

CREATE TABLE user (
  userID int NOT NULL AUTO_INCREMENT,
  username varchar(100) NOT NULL,
  password varchar(100) NOT NULL,
  phone_number varchar(20) NOT NULL,
  email_address varchar(100) NOT NULL,
  nric varchar(20) NOT NULL,
  age int NOT NULL,
  gender varchar(20) NOT NULL,
  role varchar(20) NOT NULL DEFAULT 'user',
  PRIMARY KEY (userID),
  UNIQUE KEY unique_email (email_address)
);

CREATE TABLE books (
  bookID int NOT NULL AUTO_INCREMENT,
  userID int NOT NULL,
  title varchar(100) NOT NULL,
  author varchar(100) NOT NULL,
  genre varchar(60) NOT NULL,
  price decimal(8,2) NOT NULL,
  stock int NOT NULL,
  image varchar(1000) DEFAULT NULL,
  PRIMARY KEY (bookID),
  KEY userID (userID),
  CONSTRAINT fk_book_user FOREIGN KEY (userID) REFERENCES user(userID) ON DELETE CASCADE
);

CREATE TABLE orders (
  orderID int NOT NULL AUTO_INCREMENT,
  userID int NOT NULL,
  bookID int NOT NULL,
  quantity int NOT NULL,
  status varchar(30) NOT NULL DEFAULT 'Pending',
  order_date timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (orderID),
  KEY userID (userID),
  KEY bookID (bookID),
  CONSTRAINT fk_order_user FOREIGN KEY (userID) REFERENCES user(userID) ON DELETE CASCADE,
  CONSTRAINT fk_order_book FOREIGN KEY (bookID) REFERENCES books(bookID) ON DELETE CASCADE
);

INSERT INTO user (userID, username, password, phone_number, email_address, nric, age, gender, role) VALUES
(1, 'admin', SHA1('password'), '90000001', 'admin@bookstore.com', 'S1234567A', 25, 'Other', 'admin'),
(2, 'ray', SHA1('password'), '90000002', 'ray@bookstore.com', 'S2345678B', 20, 'Male', 'user');

INSERT INTO books (bookID, userID, title, author, genre, price, stock, image) VALUES
(1, 1, 'Introduction to Cybersecurity', 'A. Tan', 'Technology', 29.90, 12, NULL),
(2, 1, 'Web Application Security Basics', 'B. Lim', 'Technology', 34.50, 8, NULL),
(3, 2, 'Database Design Made Simple', 'C. Wong', 'Education', 24.00, 15, NULL),
(4, 2, 'Project Management Essentials', 'D. Lee', 'Business', 27.80, 6, NULL);

INSERT INTO orders (orderID, userID, bookID, quantity, status) VALUES
(1, 2, 1, 1, 'Pending'),
(2, 2, 3, 2, 'Confirmed');
