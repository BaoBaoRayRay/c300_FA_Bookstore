// Bookstore version of the CA2 Express application

const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const multer = require('multer');
const flash = require('connect-flash');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const app = express();
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

app.use(session({
  secret: 'bookstore-secret',
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 }
}));
app.use(flash());

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage: storage });

const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Mother3Creeperz',
  database: 'bookstore_db'
});
const pool = connection.promise();

connection.connect((err) => {
  if (err) {
    console.error('Error connecting to MySQL:', err.message);
    return;
  }
  console.log('Connected to MySQL database');
});

const checkAuthenticated = (req, res, next) => {
  if (req.session.user) {
    return next();
  }
  req.flash('error', 'You must be logged in first.');
  res.redirect('/login');
};

const checkAdmin = (req, res, next) => {
  if (req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  req.flash('error', 'Access denied.');
  res.redirect('/dashboard');
};

const validateRegistration = (req, res, next) => {
  const { username, password, phone_number, email_address, nric, age, gender, role } = req.body;
  if (!username || !password || !phone_number || !email_address || !nric || !age || !gender || !role) {
    req.flash('error', 'All fields are required.');
    return res.redirect('/register');
  }
  if (password.length < 6) {
    req.flash('error', 'Password must be at least 6 characters long.');
    req.flash('formData', req.body);
    return res.redirect('/register');
  }
  next();
};

app.get('/', (req, res) => {
  connection.query('SELECT * FROM books ORDER BY bookID DESC LIMIT 6', (err, books) => {
    if (err) {
      console.error('Homepage error:', err.message);
      return res.send('Homepage database error: ' + err.message);
    }

    res.render('index', {
      books: books,
      messages: req.flash('success'),
      sessionUser: req.session.user
    });
  });
});

app.get('/register', (req, res) => {
  res.render('register', { messages: req.flash('error'), formData: req.flash('formData')[0] });
});

app.post('/register', validateRegistration, (req, res) => {
  const { username, password, phone_number, email_address, nric, age, gender, role } = req.body;
  const sql = 'INSERT INTO user (username, password, phone_number, email_address, nric, age, gender, role) VALUES (?, SHA1(?), ?, ?, ?, ?, ?, ?)';
  connection.query(sql, [username, password, phone_number, email_address, nric, age, gender, role], (err) => {
    if (err) {
      console.error('Registration error:', err.message);
      req.flash('error', 'Registration failed.');
      return res.redirect('/register');
    }
    req.flash('success', 'Registration successful. Please log in.');
    res.redirect('/login');
  });
});

app.get('/login', (req, res) => {
  res.render('login', { messages: req.flash('success'), errors: req.flash('error') });
});

app.post('/login', (req, res) => {
  const { username, email_address, password } = req.body;

  if (!username || !email_address || !password) {
    req.flash('error', 'All fields are required.');
    return res.redirect('/login');
  }

  const sql = 'SELECT * FROM user WHERE username = ? AND email_address = ? AND password = SHA1(?)';

  connection.query(sql, [username, email_address, password], (err, results) => {
    if (err) {
      console.error('Login error:', err.message);
      return res.send('Login database error: ' + err.message);
    }

    if (results.length === 0) {
      req.flash('error', 'Invalid username, email or password.');
      return res.redirect('/login');
    }

    req.session.user = results[0];
    req.flash('success', 'Login successful.');

    req.session.save(() => {
      if (results[0].role === 'admin') {
        return res.redirect('/admin');
      }

      return res.redirect('/dashboard');
    });
  });
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

app.get('/dashboard', checkAuthenticated, async (req, res, next) => {
  try {
    const [books] = await pool.query('SELECT * FROM books WHERE userID = ? ORDER BY bookID DESC', [req.session.user.userID]);
    const [orders] = await pool.query('SELECT orders.*, books.title FROM orders JOIN books ON orders.bookID = books.bookID WHERE orders.userID = ? ORDER BY orderID DESC', [req.session.user.userID]);
    res.render('dashboard', { user: req.session.user, books, orders, messages: req.flash('success') });
  } catch (err) {
    next(err);
  }
});

app.get('/admin', checkAuthenticated, checkAdmin, (req, res) => {
  const term = req.query.search ? req.query.search.toLowerCase() : '';
  let sql = 'SELECT * FROM user';
  const values = [];
  if (term) {
    sql += ' WHERE LOWER(username) LIKE ?';
    values.push('%' + term + '%');
  }
  connection.query(sql, values, (err, users) => {
    if (err) return res.status(500).send('Database error');
    res.render('admin', { user: req.session.user, users, messages: req.flash('success'), searchTerm: term });
  });
});

app.get('/user/:id', checkAuthenticated, checkAdmin, (req, res) => {
  connection.query('SELECT * FROM user WHERE userID = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).send('Database error');
    if (results.length === 0) return res.status(404).send('User not found');
    res.render('user', { user: req.session.user, selectedUser: results[0], messages: req.flash('success') });
  });
});

app.get('/updateUser/:id', checkAuthenticated, checkAdmin, (req, res) => {
  connection.query('SELECT * FROM user WHERE userID = ?', [req.params.id], (err, results) => {
    if (err || results.length === 0) return res.redirect('/admin');
    res.render('updateUser', { user: req.session.user, selectedUser: results[0], messages: req.flash('error') });
  });
});

app.post('/updateUser/:id', checkAuthenticated, checkAdmin, (req, res) => {
  const { username, email_address, phone_number, age, gender, role } = req.body;
  const sql = 'UPDATE user SET username = ?, email_address = ?, phone_number = ?, age = ?, gender = ?, role = ? WHERE userID = ?';
  connection.query(sql, [username, email_address, phone_number, age, gender, role, req.params.id], (err) => {
    if (err) {
      req.flash('error', 'Could not update user.');
      return res.redirect('/updateUser/' + req.params.id);
    }
    req.flash('success', 'User updated.');
    res.redirect('/admin');
  });
});

app.post('/deleteUser/:id', checkAuthenticated, checkAdmin, (req, res) => {
  connection.query('DELETE FROM user WHERE userID = ?', [req.params.id], () => res.redirect('/admin'));
});

app.get('/viewBooks', checkAuthenticated, (req, res) => {
  const term = req.query.search ? req.query.search.toLowerCase() : '';
  let sql = 'SELECT * FROM books';
  const values = [];
  if (req.session.user.role !== 'admin') {
    sql += ' WHERE userID = ?';
    values.push(req.session.user.userID);
  }
  if (term) {
    sql += values.length ? ' AND LOWER(title) LIKE ?' : ' WHERE LOWER(title) LIKE ?';
    values.push('%' + term + '%');
  }
  sql += ' ORDER BY bookID DESC';
  connection.query(sql, values, (err, books) => {
    if (err) return res.status(500).send('Error retrieving books');
    res.render('viewBooks', { books, searchTerm: term });
  });
});

app.get('/addBook', checkAuthenticated, (req, res) => {
  res.render('AddBook', { message: req.flash('error') });
});

app.post('/addBook', checkAuthenticated, upload.single('bookImage'), (req, res) => {
  const { title, author, genre, price, stock } = req.body;
  const image = req.file ? '/uploads/' + req.file.filename : null;
  const sql = 'INSERT INTO books (userID, title, author, genre, price, stock, image) VALUES (?, ?, ?, ?, ?, ?, ?)';
  connection.query(sql, [req.session.user.userID, title, author, genre, price, stock, image], (err) => {
    if (err) {
      req.flash('error', 'Could not add book.');
      return res.redirect('/addBook');
    }
    req.flash('success', 'Book added successfully.');
    res.redirect('/viewBooks');
  });
});

app.get('/book/:id', (req, res) => {
  connection.query('SELECT * FROM books WHERE bookID = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).send('Error retrieving book');
    if (results.length === 0) return res.status(404).send('Book not found');
    res.render('book', { book: results[0], sessionUser: req.session.user });
  });
});

app.get('/updateBook/:id', checkAuthenticated, (req, res) => {
  connection.query('SELECT * FROM books WHERE bookID = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).send('Error fetching book');
    if (results.length === 0) return res.status(404).send('Book not found');
    const book = results[0];
    if (req.session.user.role !== 'admin' && book.userID !== req.session.user.userID) {
      req.flash('error', 'Unauthorized to update this book.');
      return res.redirect('/viewBooks');
    }
    res.render('UpdateBook', { book, messages: req.flash('error') });
  });
});

app.post('/updateBook/:id', checkAuthenticated, upload.single('bookImage'), (req, res) => {
  const { title, author, genre, price, stock, currentImage } = req.body;
  const image = req.file ? '/uploads/' + req.file.filename : currentImage;
  const sql = 'UPDATE books SET title = ?, author = ?, genre = ?, price = ?, stock = ?, image = ? WHERE bookID = ?';
  connection.query(sql, [title, author, genre, price, stock, image, req.params.id], (err) => {
    if (err) return res.status(500).send('Error updating book');
    res.redirect('/viewBooks');
  });
});

app.post('/deleteBook/:id', checkAuthenticated, (req, res) => {
  connection.query('DELETE FROM books WHERE bookID = ?', [req.params.id], (err) => {
    if (err) return res.status(500).send('Error deleting book');
    res.redirect('/viewBooks');
  });
});

app.get('/viewOrders', checkAuthenticated, (req, res) => {
  const sql = req.session.user.role === 'admin'
    ? 'SELECT orders.*, user.username, books.title FROM orders JOIN user ON orders.userID = user.userID JOIN books ON orders.bookID = books.bookID ORDER BY orderID DESC'
    : 'SELECT orders.*, books.title FROM orders JOIN books ON orders.bookID = books.bookID WHERE orders.userID = ? ORDER BY orderID DESC';
  const values = req.session.user.role === 'admin' ? [] : [req.session.user.userID];
  connection.query(sql, values, (err, orders) => {
    if (err) return res.status(500).send('Error retrieving orders');
    res.render('viewOrders', { orders });
  });
});

app.get('/addOrder', checkAuthenticated, (req, res) => {
  connection.query('SELECT * FROM books ORDER BY title', (err, books) => {
    if (err) return res.status(500).send('Error retrieving books');
    res.render('AddOrder', { books, message: req.flash('error') });
  });
});

app.post('/addOrder', checkAuthenticated, (req, res) => {
  const { bookID, quantity, status } = req.body;
  const sql = 'INSERT INTO orders (userID, bookID, quantity, status) VALUES (?, ?, ?, ?)';
  connection.query(sql, [req.session.user.userID, bookID, quantity, status], (err) => {
    if (err) {
      req.flash('error', 'Could not add order.');
      return res.redirect('/addOrder');
    }
    req.flash('success', 'Order added successfully.');
    res.redirect('/viewOrders');
  });
});

app.get('/updateOrder/:id', checkAuthenticated, (req, res) => {
  const sql = 'SELECT orders.*, books.title FROM orders JOIN books ON orders.bookID = books.bookID WHERE orderID = ?';
  connection.query(sql, [req.params.id], (err, results) => {
    if (err) return res.status(500).send('Error fetching order');
    if (results.length === 0) return res.status(404).send('Order not found');
    const order = results[0];
    if (req.session.user.role !== 'admin' && order.userID !== req.session.user.userID) {
      return res.redirect('/viewOrders');
    }
    res.render('UpdateOrder', { order, messages: req.flash('error') });
  });
});

app.post('/updateOrder/:id', checkAuthenticated, (req, res) => {
  const { quantity, status } = req.body;
  connection.query('UPDATE orders SET quantity = ?, status = ? WHERE orderID = ?', [quantity, status, req.params.id], (err) => {
    if (err) return res.status(500).send('Error updating order');
    res.redirect('/viewOrders');
  });
});

app.post('/deleteOrder/:id', checkAuthenticated, (req, res) => {
  connection.query('DELETE FROM orders WHERE orderID = ?', [req.params.id], (err) => {
    if (err) return res.status(500).send('Error deleting order');
    res.redirect('/viewOrders');
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Server is running on port http://localhost:' + PORT);
});
